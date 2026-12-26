"""Согласие с политикой: хранится по vk_user_id, даже до появления строки в users."""

from __future__ import annotations

from datetime import datetime, timezone

from _lib_path import ensure_lib_path

ensure_lib_path()

from utils.postgres import run_db  # noqa: E402

PRIVACY_CONSENT_VERSION = "2026-12-23"


def _normalize_version(value: object) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def get_privacy_consent_version(vk_user_id: int) -> str | None:
    def query(cur):
        cur.execute(
            """
            SELECT privacy_consent_version
            FROM (
              SELECT privacy_consent_version, 1 AS source_order
              FROM privacy_consents
              WHERE vk_user_id = %s
              UNION ALL
              SELECT privacy_consent_version, 2 AS source_order
              FROM users
              WHERE vk_user_id = %s
            ) stored
            WHERE privacy_consent_version IS NOT NULL
              AND btrim(privacy_consent_version) <> ''
            ORDER BY source_order
            LIMIT 1
            """,
            (vk_user_id, vk_user_id),
        )
        row = cur.fetchone()
        return _normalize_version(row.get("privacy_consent_version") if row else None)

    return run_db(query, commit=False)


def has_current_privacy_consent(vk_user_id: int) -> bool:
    return get_privacy_consent_version(vk_user_id) == PRIVACY_CONSENT_VERSION


def save_privacy_consent(vk_user_id: int) -> None:
    accepted_at = datetime.now(timezone.utc)

    def upsert_consent(cur):
        cur.execute(
            """
            INSERT INTO privacy_consents (
              vk_user_id, privacy_consent_version, privacy_consent_at
            )
            VALUES (%s, %s, %s)
            ON CONFLICT (vk_user_id) DO UPDATE SET
              privacy_consent_version = EXCLUDED.privacy_consent_version,
              privacy_consent_at = EXCLUDED.privacy_consent_at
            """,
            (vk_user_id, PRIVACY_CONSENT_VERSION, accepted_at),
        )

    def update_user(cur):
        cur.execute(
            """
            UPDATE users
            SET privacy_consent_version = %s,
                privacy_consent_at = %s
            WHERE vk_user_id = %s
            """,
            (PRIVACY_CONSENT_VERSION, accepted_at, vk_user_id),
        )

    # Pooler рвёт соединение на нескольких командах в одной транзакции.
    run_db(upsert_consent)
    run_db(update_user)
