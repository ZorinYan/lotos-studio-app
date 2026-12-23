"""Хранение аккаунтов сотрудников в локальном SQLite."""

from __future__ import annotations

from typing import Any

from utils.sqlite_db import row_to_dict, run_db


def staff_table_available() -> bool:
    def query(cur):
        cur.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'staff_accounts'",
        )
        return cur.fetchone() is not None

    return run_db(query, commit=False)


def _row_to_profile(row: dict | None) -> dict | None:
    if not row:
        return None
    return {
        "phone": row["phone"],
        "yclients_staff_id": int(row["yclients_staff_id"]),
        "yclients_user_id": int(row["yclients_user_id"]) if row.get("yclients_user_id") else None,
        "staff_name": row["staff_name"],
        "specialization": row.get("specialization"),
        "position_title": row.get("position_title"),
        "vk_user_id": int(row["vk_user_id"]) if row.get("vk_user_id") else None,
        "password_hash": row.get("password_hash"),
        "logged_in": bool(row.get("logged_in")),
        "color_scheme": row.get("color_scheme") or "light",
    }


def fetch_by_phone(phone: str) -> dict | None:
    def query(cur):
        cur.execute("SELECT * FROM staff_accounts WHERE phone = ? LIMIT 1", (phone,))
        return row_to_dict(cur.fetchone())

    return _row_to_profile(run_db(query, commit=False))


def fetch_by_vk_user_id(vk_user_id: int) -> dict | None:
    def query(cur):
        cur.execute(
            """
            SELECT *
            FROM staff_accounts
            WHERE vk_user_id = ? AND logged_in = 1
            LIMIT 1
            """,
            (vk_user_id,),
        )
        return row_to_dict(cur.fetchone())

    return _row_to_profile(run_db(query, commit=False))


def has_password(phone: str) -> bool:
    def query(cur):
        cur.execute(
            """
            SELECT 1
            FROM staff_accounts
            WHERE phone = ? AND password_hash IS NOT NULL
            LIMIT 1
            """,
            (phone,),
        )
        return cur.fetchone() is not None

    return run_db(query, commit=False)


def upsert_profile(
    *,
    phone: str,
    yclients_staff_id: int,
    staff_name: str,
    yclients_user_id: int | None = None,
    specialization: str | None = None,
    position_title: str | None = None,
) -> None:
    def mutate(cur):
        cur.execute(
            """
            INSERT INTO staff_accounts (
              phone, yclients_staff_id, yclients_user_id,
              staff_name, specialization, position_title
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(phone) DO UPDATE SET
              yclients_staff_id = excluded.yclients_staff_id,
              yclients_user_id = COALESCE(excluded.yclients_user_id, staff_accounts.yclients_user_id),
              staff_name = excluded.staff_name,
              specialization = excluded.specialization,
              position_title = excluded.position_title
            """,
            (
                phone,
                yclients_staff_id,
                yclients_user_id,
                staff_name,
                specialization,
                position_title,
            ),
        )

    run_db(mutate)


def save_password(vk_user_id: int, phone: str, password_hash: str) -> None:
    def mutate(cur):
        cur.execute(
            """
            UPDATE staff_accounts
            SET password_hash = ?,
                vk_user_id = ?,
                logged_in = 1,
                last_login_at = CURRENT_TIMESTAMP
            WHERE phone = ?
            """,
            (password_hash, vk_user_id, phone),
        )
        if cur.rowcount == 0:
            raise LookupError("staff profile not found")

    run_db(mutate)


def finish_password_login(vk_user_id: int, phone: str, row: dict[str, Any]) -> None:
    def mutate(cur):
        cur.execute(
            "UPDATE staff_accounts SET logged_in = 0 WHERE vk_user_id = ? AND phone <> ?",
            (vk_user_id, phone),
        )
        cur.execute(
            """
            UPDATE staff_accounts
            SET vk_user_id = ?,
                logged_in = 1,
                last_login_at = CURRENT_TIMESTAMP
            WHERE phone = ?
            """,
            (vk_user_id, phone),
        )
        if cur.rowcount == 0:
            raise LookupError("staff profile not found")

    run_db(mutate)


def clear_session(vk_user_id: int) -> None:
    def mutate(cur):
        cur.execute(
            "UPDATE staff_accounts SET logged_in = 0 WHERE vk_user_id = ?",
            (vk_user_id,),
        )

    run_db(mutate)


def update_color_scheme(vk_user_id: int, color_scheme: str) -> dict:
    scheme = color_scheme if color_scheme in ("light", "dark") else "light"

    def mutate(cur):
        cur.execute(
            """
            UPDATE staff_accounts
            SET color_scheme = ?
            WHERE vk_user_id = ? AND logged_in = 1
            """,
            (scheme, vk_user_id),
        )
        if cur.rowcount == 0:
            raise LookupError("staff profile not found")
        cur.execute(
            """
            SELECT *
            FROM staff_accounts
            WHERE vk_user_id = ? AND logged_in = 1
            LIMIT 1
            """,
            (vk_user_id,),
        )
        return row_to_dict(cur.fetchone())

    result = run_db(mutate)
    profile = _row_to_profile(result)
    if not profile:
        raise LookupError("staff profile not found")
    return profile
