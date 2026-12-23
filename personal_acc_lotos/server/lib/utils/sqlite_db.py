"""Локальное SQLite-хранилище мини-приложения. Без внешнего Postgres/Supabase."""

from __future__ import annotations

import logging
import os
import sqlite3
import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import TypeVar

logger = logging.getLogger(__name__)

T = TypeVar("T")

_lock = threading.RLock()
_initialized = False

_SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  vk_user_id            INTEGER PRIMARY KEY,
  phone                 TEXT UNIQUE NOT NULL,
  client_name           TEXT,
  favorite_staff_id     INTEGER,
  favorite_staff_name   TEXT,
  last_booking          TEXT,
  notifications_enabled INTEGER DEFAULT 0,
  linked_at             TEXT DEFAULT CURRENT_TIMESTAMP,
  auth_method           TEXT,
  password_hash         TEXT,
  logged_in             INTEGER DEFAULT 0,
  color_scheme          TEXT DEFAULT 'light',
  welcome_banner_seen   INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS staff_accounts (
  phone                 TEXT PRIMARY KEY,
  yclients_staff_id     INTEGER NOT NULL,
  yclients_user_id      INTEGER,
  staff_name            TEXT NOT NULL,
  specialization        TEXT,
  position_title        TEXT,
  vk_user_id            INTEGER,
  password_hash         TEXT,
  logged_in             INTEGER DEFAULT 0,
  color_scheme          TEXT DEFAULT 'light',
  linked_at             TEXT DEFAULT CURRENT_TIMESTAMP,
  last_login_at         TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_accounts_yclients_staff_id
  ON staff_accounts (yclients_staff_id);

CREATE INDEX IF NOT EXISTS idx_staff_accounts_vk_user_id
  ON staff_accounts (vk_user_id);

CREATE TABLE IF NOT EXISTS demo_sessions (
  vk_user_id            INTEGER PRIMARY KEY,
  logged_in             INTEGER DEFAULT 0,
  color_scheme          TEXT DEFAULT 'light',
  welcome_banner_seen   INTEGER DEFAULT 0,
  favorite_staff_id     INTEGER,
  favorite_staff_name   TEXT
);
"""


def sqlite_path() -> Path:
    raw = os.getenv("SQLITE_PATH", "").strip()
    if raw:
        return Path(raw)
    return Path(__file__).resolve().parent.parent.parent / "data" / "lotos.sqlite"


def _connect() -> sqlite3.Connection:
    path = sqlite_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, timeout=15, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def _ensure_user_columns(conn: sqlite3.Connection) -> None:
    columns = {row[1] for row in conn.execute("PRAGMA table_info(users)")}
    if "privacy_consent_at" not in columns:
        conn.execute("ALTER TABLE users ADD COLUMN privacy_consent_at TEXT")
    if "privacy_consent_version" not in columns:
        conn.execute("ALTER TABLE users ADD COLUMN privacy_consent_version TEXT")
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS demo_sessions (
          vk_user_id            INTEGER PRIMARY KEY,
          logged_in             INTEGER DEFAULT 0,
          color_scheme          TEXT DEFAULT 'light',
          welcome_banner_seen   INTEGER DEFAULT 0,
          favorite_staff_id     INTEGER,
          favorite_staff_name   TEXT
        )
        """
    )


def init_db() -> None:
    global _initialized
    with _lock:
        if _initialized and sqlite_path().exists():
            conn = _connect()
            try:
                _ensure_user_columns(conn)
                conn.commit()
            finally:
                conn.close()
            return
        conn = _connect()
        try:
            conn.executescript(_SCHEMA)
            _ensure_user_columns(conn)
            conn.commit()
        finally:
            conn.close()
        _initialized = True
        logger.info("SQLite storage ready: %s", sqlite_path())


def reset_sqlite_state() -> None:
    global _initialized
    with _lock:
        _initialized = False


def close_db() -> None:
    reset_sqlite_state()


def row_to_dict(row: sqlite3.Row | None) -> dict | None:
    if row is None:
        return None
    return {key: row[key] for key in row.keys()}


@contextmanager
def db_cursor(*, commit: bool = True) -> Iterator[sqlite3.Cursor]:
    init_db()
    with _lock:
        conn = _connect()
        try:
            cur = conn.cursor()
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


def run_db(callback: Callable[[sqlite3.Cursor], T], *, commit: bool = True) -> T:
    with db_cursor(commit=commit) as cur:
        return callback(cur)
