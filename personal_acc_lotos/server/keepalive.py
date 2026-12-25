"""Периодический ping /health — не даёт Free Web Service на Render заснуть.

Раз в сутки дополнительно пингует /health?db=true, чтобы бесплатный Supabase
не ставил проект на паузу из-за недели без запросов к базе.
"""

from __future__ import annotations

import logging
import os
import threading
from urllib.error import URLError
from urllib.request import Request, urlopen

logger = logging.getLogger(__name__)

DEFAULT_INTERVAL_SEC = 540
DEFAULT_DB_INTERVAL_SEC = 86_400


def _is_local_url(url: str) -> bool:
    lower = url.lower()
    return "127.0.0.1" in lower or "localhost" in lower


def _collect_base_urls() -> list[str]:
    urls: list[str] = []
    primary = os.getenv("KEEPALIVE_URL") or os.getenv("RENDER_EXTERNAL_URL")
    if primary:
        urls.append(primary.strip().rstrip("/"))

    extra = os.getenv("KEEPALIVE_EXTRA_URLS", "")
    for part in extra.split(","):
        part = part.strip().rstrip("/")
        if part and part not in urls:
            urls.append(part)
    return [url for url in urls if not _is_local_url(url)]


class KeepAliveService:
    def __init__(
        self,
        base_urls: list[str],
        interval_sec: int,
        *,
        db_interval_sec: int | None = None,
    ) -> None:
        self.urls = [f"{url}/health" for url in base_urls]
        self.db_urls = (
            [f"{url}/health?db=true" for url in base_urls] if db_interval_sec else []
        )
        self.interval_sec = max(interval_sec, 300)
        self.db_interval_sec = max(db_interval_sec or DEFAULT_DB_INTERVAL_SEC, 3_600)
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._db_thread: threading.Thread | None = None

    def start(self) -> None:
        self._thread = threading.Thread(target=self._loop, name="keepalive", daemon=True)
        self._thread.start()
        logger.info(
            "Keep-alive: %s каждые %s сек",
            ", ".join(self.urls),
            self.interval_sec,
        )
        if self.db_urls:
            self._db_thread = threading.Thread(
                target=self._db_loop,
                name="keepalive-db",
                daemon=True,
            )
            self._db_thread.start()
            logger.info(
                "Keep-alive DB: %s каждые %s сек",
                ", ".join(self.db_urls),
                self.db_interval_sec,
            )

    def stop(self) -> None:
        self._stop.set()

    def _ping(self, url: str) -> None:
        request = Request(url, method="GET")
        with urlopen(request, timeout=30) as response:
            if response.status != 200:
                logger.warning("Keep-alive %s: HTTP %s", url, response.status)

    def _ping_urls(self, urls: list[str]) -> None:
        for url in urls:
            if self._stop.is_set():
                break
            try:
                self._ping(url)
            except URLError as error:
                logger.warning("Keep-alive %s: %s", url, error)
            except Exception:
                logger.exception("Keep-alive %s", url)

    def _loop(self) -> None:
        self._stop.wait(30)
        while not self._stop.is_set():
            self._ping_urls(self.urls)
            self._stop.wait(self.interval_sec)

    def _db_loop(self) -> None:
        self._stop.wait(60)
        while not self._stop.is_set():
            self._ping_urls(self.db_urls)
            self._stop.wait(self.db_interval_sec)


def start_from_env() -> KeepAliveService | None:
    if os.getenv("KEEPALIVE_ENABLED", "").strip().lower() in {"0", "false", "no", "off"}:
        return None

    # Локально без Render — keep-alive не нужен и может мешать.
    if not os.getenv("RENDER_EXTERNAL_URL", "").strip() and not os.getenv("KEEPALIVE_URL", "").strip():
        return None

    urls = _collect_base_urls()
    if not urls:
        return None

    interval = int(os.getenv("KEEPALIVE_INTERVAL_SEC", str(DEFAULT_INTERVAL_SEC)))
    ping_db = os.getenv("KEEPALIVE_PING_DB", "true").strip().lower() not in {
        "0",
        "false",
        "no",
        "off",
    }
    db_interval = None
    if ping_db:
        db_interval = int(os.getenv("KEEPALIVE_DB_INTERVAL_SEC", str(DEFAULT_DB_INTERVAL_SEC)))
    service = KeepAliveService(urls, interval, db_interval_sec=db_interval)
    service.start()
    return service
