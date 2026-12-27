"""Подключение к PostgreSQL (Supabase) — одно соединение на запрос (PgBouncer transaction mode)."""

from __future__ import annotations

import logging
import os
import sys
import time
from collections.abc import Callable
from contextlib import contextmanager
from typing import Iterator, TypeVar
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

import psycopg
from psycopg.rows import dict_row

logger = logging.getLogger(__name__)

_conninfo: str | None = None
_conn_kwargs: dict | None = None

CONNECT_TIMEOUT_SEC = 10
DB_RETRY_ATTEMPTS = 3
DB_RETRY_BACKOFF_SEC = 0.15

_RETRY_ERRORS = (
    psycopg.OperationalError,
    psycopg.InterfaceError,
)

T = TypeVar("T")


def database_configured() -> bool:
    return bool(os.getenv("DATABASE_URL", "").strip())


def _log_connection_target(url: str) -> None:
    parsed = urlparse(url)
    host = parsed.hostname or "?"
    port = parsed.port or 5432
    user = parsed.username or "?"
    logger.info("PostgreSQL target: %s:%s (user=%s)", host, port, user)
    if "pooler.supabase.com" in host.lower():
        if port != 6543:
            logger.warning(
                "Supabase pooler на порту %s — для transaction mode нужен порт 6543",
                port,
            )
        if user == "postgres":
            logger.warning(
                "Supabase pooler: логин должен быть postgres.<project-ref>, не просто postgres",
            )


def require_database_url() -> str:
    url = os.getenv("DATABASE_URL", "").strip()
    if not url:
        raise RuntimeError(
            "DATABASE_URL не задан. Добавьте строку подключения Supabase в .env.",
        )
    normalized = _normalize_database_url(url)
    host = (urlparse(normalized).hostname or "").lower()
    if host.endswith(".supabase.co"):
        raise RuntimeError(
            "DATABASE_URL указывает на db.*.supabase.co (Direct). "
            "Используйте Transaction pooler: *.pooler.supabase.com:6543",
        )
    _log_connection_target(normalized)
    return normalized


def _uses_supabase_pgbouncer(url: str) -> bool:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if "pooler.supabase.com" not in host:
        return False
    if parsed.port == 6543:
        return True
    return "pgbouncer=true" in (parsed.query or "").lower()


def _normalize_database_url(url: str) -> str:
    parsed = urlparse(url)
    params = parse_qs(parsed.query, keep_blank_values=True)
    changed = False

    if "sslmode" not in params:
        params["sslmode"] = ["require"]
        changed = True
    if sys.platform == "win32" and "gssencmode" not in params:
        params["gssencmode"] = ["disable"]
        changed = True

    if not changed:
        return url
    query = urlencode({key: values[0] for key, values in params.items()})
    return urlunparse(parsed._replace(query=query))


def _connection_kwargs(conninfo: str) -> dict:
    kwargs: dict = {
        "row_factory": dict_row,
        "connect_timeout": CONNECT_TIMEOUT_SEC,
        "autocommit": False,
    }
    if _uses_supabase_pgbouncer(conninfo):
        kwargs["prepare_threshold"] = None
    return kwargs


def _ensure_conn_params() -> tuple[str, dict]:
    global _conninfo, _conn_kwargs
    if _conninfo is None:
        _conninfo = require_database_url()
        _conn_kwargs = _connection_kwargs(_conninfo)
    return _conninfo, _conn_kwargs


def reset_pool() -> None:
    reset_pg_state()


def reset_pg_state() -> None:
    """Сбросить кэш параметров подключения (после reload / stop)."""
    global _conninfo, _conn_kwargs
    _conninfo = None
    _conn_kwargs = None


@contextmanager
def db_cursor(*, commit: bool = True) -> Iterator[psycopg.Cursor]:
    conninfo, kwargs = _ensure_conn_params()
    conn = psycopg.connect(conninfo, **kwargs)
    try:
        with conn.cursor() as cur:
            yield cur
        if commit:
            conn.commit()
        else:
            conn.rollback()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def run_db(
    callback: Callable[[psycopg.Cursor], T],
    *,
    commit: bool = True,
) -> T:
    last_error: Exception | None = None
    for attempt in range(DB_RETRY_ATTEMPTS):
        try:
            with db_cursor(commit=commit) as cur:
                return callback(cur)
        except _RETRY_ERRORS as exc:
            last_error = exc
            logger.warning(
                "DB attempt %s/%s failed: %s",
                attempt + 1,
                DB_RETRY_ATTEMPTS,
                exc,
            )
            if attempt + 1 >= DB_RETRY_ATTEMPTS:
                raise
            time.sleep(DB_RETRY_BACKOFF_SEC * (attempt + 1))
    if last_error:
        raise last_error
    raise RuntimeError("run_db finished without result")


def run_auth_db(callback: Callable[[psycopg.Cursor], T]) -> T:
    return run_db(callback)


_SCHEMA_STATEMENTS = (
    """
    CREATE TABLE IF NOT EXISTS users (
      vk_user_id            BIGINT PRIMARY KEY,
      phone                 VARCHAR(11) UNIQUE NOT NULL,
      client_name           TEXT,
      favorite_staff_id     INTEGER,
      favorite_staff_name   TEXT,
      last_booking          JSONB,
      notifications_enabled BOOLEAN DEFAULT FALSE,
      linked_at             TIMESTAMPTZ DEFAULT NOW(),
      auth_method           TEXT,
      password_hash         TEXT,
      logged_in             BOOLEAN DEFAULT FALSE,
      color_scheme          TEXT DEFAULT 'light',
      welcome_banner_seen   BOOLEAN DEFAULT FALSE,
      privacy_consent_at    TIMESTAMPTZ,
      privacy_consent_version TEXT
    )
    """,
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS logged_in BOOLEAN DEFAULT FALSE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS color_scheme TEXT DEFAULT 'light'",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS welcome_banner_seen BOOLEAN DEFAULT FALSE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS privacy_consent_at TIMESTAMPTZ",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS privacy_consent_version TEXT",
    """
    CREATE TABLE IF NOT EXISTS privacy_consents (
      vk_user_id              BIGINT PRIMARY KEY,
      privacy_consent_version TEXT NOT NULL,
      privacy_consent_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    "ALTER TABLE privacy_consents ENABLE ROW LEVEL SECURITY",
    "REVOKE ALL ON TABLE privacy_consents FROM anon, authenticated",
    """
    CREATE TABLE IF NOT EXISTS staff_accounts (
      phone                 VARCHAR(11) PRIMARY KEY,
      yclients_staff_id     INTEGER NOT NULL,
      yclients_user_id      INTEGER,
      staff_name            TEXT NOT NULL,
      specialization        TEXT,
      position_title        TEXT,
      vk_user_id            BIGINT,
      password_hash         TEXT,
      logged_in             BOOLEAN DEFAULT FALSE,
      color_scheme          TEXT DEFAULT 'light',
      linked_at             TIMESTAMPTZ DEFAULT NOW(),
      last_login_at         TIMESTAMPTZ
    )
    """,
    "ALTER TABLE staff_accounts ADD COLUMN IF NOT EXISTS color_scheme TEXT DEFAULT 'light'",
    """
    CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_accounts_yclients_staff_id
      ON staff_accounts (yclients_staff_id)
    """,
    """
    CREATE INDEX IF NOT EXISTS idx_staff_accounts_vk_user_id
      ON staff_accounts (vk_user_id)
    """,
    """
    CREATE TABLE IF NOT EXISTS demo_sessions (
      vk_user_id            BIGINT PRIMARY KEY,
      logged_in             BOOLEAN DEFAULT FALSE,
      color_scheme          TEXT DEFAULT 'light',
      welcome_banner_seen   BOOLEAN DEFAULT FALSE,
      favorite_staff_id     INTEGER,
      favorite_staff_name   TEXT
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS reminder_log (
      id         BIGSERIAL PRIMARY KEY,
      vk_user_id BIGINT NOT NULL,
      kind       TEXT NOT NULL,
      entity_id  TEXT NOT NULL,
      sent_at    TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE (vk_user_id, kind, entity_id)
    )
    """,
    "ALTER TABLE users ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE staff_accounts ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE demo_sessions ENABLE ROW LEVEL SECURITY",
    "ALTER TABLE reminder_log ENABLE ROW LEVEL SECURITY",
    "REVOKE ALL ON TABLE users, staff_accounts, demo_sessions, reminder_log FROM anon, authenticated",
    """
    CREATE TABLE IF NOT EXISTS app_settings (
      id               SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      new_year_theme   BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
    """,
    """
    INSERT INTO app_settings (id, new_year_theme)
    VALUES (1, TRUE)
    ON CONFLICT (id) DO NOTHING
    """,
    "ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY",
    "REVOKE ALL ON TABLE app_settings FROM anon, authenticated",
)


def ensure_schema() -> None:
    """Создаёт недостающие таблицы и закрывает публичный доступ через anon key."""

    def migrate_one(statement: str):
        def _run(cur):
            cur.execute(statement)

        return _run

    # Transaction pooler рвёт соединение, если в одной транзакции
    # несколько команд или DDL вместе с SET LOCAL. Каждый statement — отдельно.
    for statement in _SCHEMA_STATEMENTS:
        run_db(migrate_one(statement))
    logger.info("PostgreSQL schema ready")


def ping_database() -> bool:
    if not database_configured():
        return False
    try:
        run_db(lambda cur: cur.execute("SELECT 1"), commit=False)
        return True
    except Exception as exc:
        logger.warning("PostgreSQL ping failed: %s", exc)
        return False


def close_pool() -> None:
    reset_pg_state()


def startup_warm() -> bool:
    return ping_database()
