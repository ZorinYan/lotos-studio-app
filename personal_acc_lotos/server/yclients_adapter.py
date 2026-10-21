"""Фабрика YClientsClient для мини-приложения."""

from _lib_path import ensure_lib_path
from miniapp_config import MiniAppConfig, load_config

ensure_lib_path()

from yclients import YClientsClient, YClientsError, YClientsNetworkError, YClientsPermissionError  # noqa: E402


def create_yclients_client(config: MiniAppConfig | None = None) -> YClientsClient:
    cfg = config or load_config()
    client = YClientsClient(cfg)
    # Игнорируем системный SOCKS/HTTP-прокси (VPN) — иначе requests падает без PySocks.
    client.session.trust_env = False
    return client


__all__ = [
    "YClientsError",
    "YClientsNetworkError",
    "YClientsPermissionError",
    "create_yclients_client",
]
