"""Одноразовые коды входа через сообщения VK."""

from __future__ import annotations

import logging
import secrets
import threading
import time

from miniapp_config import MiniAppConfig
from vk_messages import send_user_message

logger = logging.getLogger(__name__)

OTP_TTL_SEC = 300
OTP_COOLDOWN_SEC = 60
OTP_MAX_SENDS_PER_HOUR = 5
OTP_MAX_VERIFY_ATTEMPTS = 5

# Коды VK, когда пользователь ещё не писал сообществу / запретил сообщения.
ALLOW_MESSAGES_ERROR_CODES = frozenset({901, 902, 15})

_lock = threading.Lock()
_pending: dict[str, dict] = {}
_send_log: dict[str, list[float]] = {}


def _key(vk_user_id: int, phone: str) -> str:
    return f"{vk_user_id}:{phone}"


def _cleanup_locked(now: float) -> None:
    expired = [key for key, entry in _pending.items() if entry["expires_at"] <= now]
    for key in expired:
        _pending.pop(key, None)


def _can_send_locked(vk_user_id: int, now: float) -> bool:
    key = str(vk_user_id)
    recent = [ts for ts in _send_log.get(key, []) if now - ts < 3600]
    _send_log[key] = recent
    return len(recent) < OTP_MAX_SENDS_PER_HOUR


def _record_send_locked(vk_user_id: int, now: float) -> None:
    key = str(vk_user_id)
    _send_log.setdefault(key, []).append(now)


def clear_login_codes() -> None:
    with _lock:
        _pending.clear()
        _send_log.clear()


def send_login_code(
    vk_user_id: int,
    phone: str,
    config: MiniAppConfig,
) -> tuple[bool, str | None, bool, str | None]:
    """Отправляет код в ЛС VK.

    Возвращает (успех, текст_ошибки, need_allow_messages, dev_code).
    `dev_code` только при skip_vk_sign (локальная разработка).
    """
    now = time.monotonic()
    with _lock:
        _cleanup_locked(now)
        if not _can_send_locked(vk_user_id, now):
            return False, "Слишком много запросов кода. Попробуйте позже.", False, None

        entry_key = _key(vk_user_id, phone)
        existing = _pending.get(entry_key)
        if existing and now - existing["sent_at"] < OTP_COOLDOWN_SEC:
            wait = int(OTP_COOLDOWN_SEC - (now - existing["sent_at"]))
            return (
                False,
                f"Подождите ещё {max(wait, 1)} сек. перед повторной отправкой.",
                False,
                None,
            )

        code = f"{secrets.randbelow(900_000) + 100_000:06d}"
        _pending[entry_key] = {
            "code": code,
            "phone": phone,
            "sent_at": now,
            "expires_at": now + OTP_TTL_SEC,
            "attempts": 0,
        }
        _record_send_locked(vk_user_id, now)

    text = (
        f"Код для входа в {config.studio_name}: {code}\n"
        "Если вы не запрашивали вход — просто проигнорируйте сообщение."
    )

    def _dev_fallback(reason: str) -> tuple[bool, str | None, bool, str | None]:
        logger.warning(
            "DEV OTP (%s) vk_user_id=%s phone=%s code=%s",
            reason,
            vk_user_id,
            phone,
            code,
        )
        return True, None, False, code

    # Локалка (SKIP_VK_SIGN): никогда не зовём VK — битый токен иначе роняет вход.
    if config.skip_vk_sign:
        return _dev_fallback("SKIP_VK_SIGN")

    if not config.vk_group_token:
        with _lock:
            _pending.pop(_key(vk_user_id, phone), None)
        return False, "VK_GROUP_TOKEN не задан на сервере.", False, None

    result = send_user_message(config.vk_group_token, vk_user_id, text)
    if result.ok:
        return True, None, False, None

    with _lock:
        _pending.pop(_key(vk_user_id, phone), None)

    if result.error_code in ALLOW_MESSAGES_ERROR_CODES:
        return (
            False,
            "Напишите сообществу любое сообщение, затем нажмите «Отправить код».",
            True,
            None,
        )
    auth_failed = result.error_code in {4, 5} or (
        bool(result.error_message)
        and "invalid access_token" in result.error_message.lower()
    )
    if auth_failed:
        return (
            False,
            "Неверный VK_GROUP_TOKEN. Обновите токен сообщества "
            "(права messages) в настройках сервера.",
            False,
            None,
        )
    return False, result.error_message or "Не удалось отправить код в VK.", False, None


def verify_login_code(vk_user_id: int, phone: str, raw_code: str) -> tuple[bool, str | None]:
    code = raw_code.strip()
    if not code.isdigit() or len(code) != 6:
        return False, "Введите 6-значный код из сообщения VK."

    now = time.monotonic()
    with _lock:
        _cleanup_locked(now)
        entry = _pending.get(_key(vk_user_id, phone))
        if not entry:
            return False, "Код устарел или не запрашивался. Запросите новый."

        if entry["attempts"] >= OTP_MAX_VERIFY_ATTEMPTS:
            _pending.pop(_key(vk_user_id, phone), None)
            return False, "Превышено число попыток. Запросите новый код."

        entry["attempts"] += 1
        if entry["code"] != code:
            return False, "Неверный код. Проверьте сообщение от сообщества студии."

        _pending.pop(_key(vk_user_id, phone), None)
        return True, None
