"""Студийные визуальные флаги. Новогодняя тема включается строкой app_settings."""

from __future__ import annotations

import logging

from _lib_path import ensure_lib_path

ensure_lib_path()

from utils.postgres import run_db  # noqa: E402

logger = logging.getLogger(__name__)


def is_new_year_theme_enabled() -> bool:
    def query(cur):
        cur.execute("SELECT new_year_theme FROM app_settings WHERE id = 1")
        row = cur.fetchone()
        if not row:
            return False
        value = row["new_year_theme"] if isinstance(row, dict) else row[0]
        return bool(value)

    try:
        return bool(run_db(query, commit=False))
    except Exception as exc:
        logger.warning("Не удалось прочитать новогоднюю тему: %s", exc)
        return False
