"""Тестовый кабинет для модерации VK: статические данные, без записи в студию."""

from __future__ import annotations

import hmac
from datetime import datetime, timedelta

from _lib_path import ensure_lib_path

ensure_lib_path()

from utils.dates import format_date_short, format_datetime_short, studio_now, studio_today  # noqa: E402
from utils.phone import format_phone_display  # noqa: E402
from utils.postgres import run_db  # noqa: E402

DEMO_PHONE = "79000000000"
DEMO_PASSWORD = "qwerty123654"
DEMO_CLIENT_NAME = "Тестовый клиент"
BOOKING_BLOCKED_MESSAGE = (
    "В тестовом кабинете запись, перенос и отмена отключены. "
    "Можно смотреть расписание, абонемент и пример записей."
)


def is_demo_phone(phone: str | None) -> bool:
    return phone == DEMO_PHONE


def password_matches(raw_password: str) -> bool:
    return hmac.compare_digest(raw_password.strip(), DEMO_PASSWORD)


def is_demo_user(vk_user_id: int) -> bool:
    row = _fetch_session(vk_user_id)
    return bool(row and row.get("logged_in"))


def demo_entry(vk_user_id: int) -> dict | None:
    row = _fetch_session(vk_user_id)
    if not row or not row.get("logged_in"):
        return None
    entry = {
        "vk_user_id": vk_user_id,
        "phone": DEMO_PHONE,
        "client_name": DEMO_CLIENT_NAME,
        "logged_in": True,
        "password_hash": "demo",
        "auth_method": "password",
        "color_scheme": row.get("color_scheme") or "light",
        "welcome_banner_seen": bool(row.get("welcome_banner_seen")),
        "vk_notifications_enabled": False,
    }
    if row.get("favorite_staff_id") is not None:
        entry["favorite_staff_id"] = int(row["favorite_staff_id"])
        entry["favorite_staff_name"] = row.get("favorite_staff_name") or "Тренер"
    return entry


def login_demo_user(vk_user_id: int) -> None:
    def mutate(cur):
        cur.execute(
            """
            INSERT INTO demo_sessions (vk_user_id, logged_in)
            VALUES (%s, TRUE)
            ON CONFLICT (vk_user_id) DO UPDATE SET logged_in = TRUE
            """,
            (vk_user_id,),
        )

    run_db(mutate)


def logout_demo_user(vk_user_id: int) -> None:
    def mutate(cur):
        cur.execute(
            "UPDATE demo_sessions SET logged_in = FALSE WHERE vk_user_id = %s",
            (vk_user_id,),
        )

    run_db(mutate)


def update_demo_entry(vk_user_id: int, **fields) -> dict:
    allowed = {
        "color_scheme",
        "welcome_banner_seen",
        "favorite_staff_id",
        "favorite_staff_name",
    }
    updates = {key: value for key, value in fields.items() if key in allowed}
    if "welcome_banner_seen" in updates:
        updates["welcome_banner_seen"] = bool(updates["welcome_banner_seen"])

    def mutate(cur):
        cur.execute(
            """
            INSERT INTO demo_sessions (vk_user_id, logged_in)
            VALUES (%s, TRUE)
            ON CONFLICT (vk_user_id) DO NOTHING
            """,
            (vk_user_id,),
        )
        if updates:
            assignments = ", ".join(f"{column} = %s" for column in updates)
            cur.execute(
                f"UPDATE demo_sessions SET {assignments} WHERE vk_user_id = %s",
                [*updates.values(), vk_user_id],
            )

    run_db(mutate)
    entry = demo_entry(vk_user_id)
    if entry is None:
        raise LookupError(f"demo user {vk_user_id} not found")
    return entry


def raise_booking_blocked() -> None:
    from auth_service import AuthError

    raise AuthError("demo_booking_blocked", BOOKING_BLOCKED_MESSAGE)


def booking_blocked_payload() -> dict:
    return {
        "canBook": False,
        "isTrial": False,
        "requiresAbonement": False,
        "hasAbonement": True,
        "reason": None,
        "message": BOOKING_BLOCKED_MESSAGE,
    }


def load_demo_home(config) -> dict:
    records = _demo_records()
    upcoming = [item for item in records if item["isUpcoming"]]
    abonement = _demo_abonement()
    return {
        "studioName": getattr(config, "studio_name", "Lotos Studio"),
        "abonement": abonement,
        "nextRecord": upcoming[0] if upcoming else None,
        "upcomingRecords": upcoming,
        "alerts": [],
        "rhythmPlan": {
            "message": "Обычно вы занимаетесь по вечерам",
            "detail": "Это пример ритма для тестового кабинета.",
            "slotsCount": 2,
            "nextDateLabel": upcoming[0]["dateLabel"] if upcoming else None,
            "serviceTitle": "Пилатес",
            "staffName": "Полина",
            "weekdayPattern": "Ср, Пт",
        },
        "isFirstVisit": False,
        "rebook": {"available": False},
        "forYou": {
            "source": "none",
            "title": "Для вас",
            "subtitle": "В тестовом кабинете запись отключена.",
            "classes": [],
        },
        "routeUrl": None,
    }


def load_demo_cabinet() -> dict:
    records = _demo_records()
    upcoming = [item for item in records if item["isUpcoming"]]
    past = [item for item in records if not item["isUpcoming"]]
    return {
        "profile": {
            "name": DEMO_CLIENT_NAME,
            "phone": DEMO_PHONE,
            "phoneDisplay": format_phone_display(DEMO_PHONE),
            "visits": 12,
            "spent": 0,
            "discount": 0,
            "firstVisitDate": past[-1]["dateLabel"] if past else None,
            "lastVisitDate": past[0]["dateLabel"] if past else None,
        },
        "abonements": [_demo_abonement()],
        "abonementUsageVisits": [
            {
                "datetime": item["datetime"],
                "dateIso": item["date"],
                "service": item["service"],
                "staff": item["staff"],
            }
            for item in past
        ],
        "upcomingRecords": upcoming,
        "recentVisits": [
            {
                "date": item["dateLabel"],
                "dateIso": item["date"],
                "service": item["service"],
                "staff": item["staff"],
            }
            for item in past
        ],
        "visitHistory": [
            {"dateIso": item["date"], "service": item["service"]}
            for item in past
            if item["date"]
        ],
    }


def load_demo_records(record_filter: str) -> dict:
    records = _demo_records()
    upcoming = [item for item in records if item["isUpcoming"]]
    past = [item for item in records if not item["isUpcoming"]]
    bundle = {
        "all": upcoming + past,
        "upcoming": upcoming,
        "past": past,
    }
    return {
        "filter": record_filter,
        "records": bundle[record_filter],
        "counts": {
            "all": len(bundle["all"]),
            "upcoming": len(upcoming),
            "past": len(past),
        },
    }


def load_demo_abonements() -> dict:
    abonement = _demo_abonement()
    return {
        "abonements": [abonement],
        "primary": abonement,
        "alerts": [],
    }


def _fetch_session(vk_user_id: int) -> dict | None:
    def query(cur):
        cur.execute(
            "SELECT * FROM demo_sessions WHERE vk_user_id = %s",
            (vk_user_id,),
        )
        row = cur.fetchone()
        return dict(row) if row else None

    try:
        return run_db(query, commit=False)
    except Exception:
        return None


def _demo_abonement() -> dict:
    expiry = studio_today() + timedelta(days=40)
    activated = studio_today() - timedelta(days=20)
    return {
        "id": 9001,
        "title": "Абонемент 8 занятий",
        "balanceRemaining": 5,
        "balanceTotal": 8,
        "services": [{"title": "Групповые занятия", "remaining": 5}],
        "isUnitedBalance": True,
        "status": "Активен",
        "statusIcon": "active",
        "number": "TEST-9000",
        "expiry": format_date_short(expiry.isoformat()),
        "expiryDate": expiry.isoformat(),
        "activatedDate": format_date_short(activated.isoformat()),
        "createdDate": format_date_short(activated.isoformat()),
        "isFrozen": False,
        "allowFreeze": False,
        "freezeLimit": None,
        "typeCost": None,
        "freezeLines": [],
    }


def _demo_records() -> list[dict]:
    now = studio_now()
    upcoming = _record(
        record_id=900001,
        when=now + timedelta(days=1, hours=2),
        service="Пилатес",
        staff="Полина",
        staff_id=101,
        upcoming=True,
    )
    past_recent = _record(
        record_id=900002,
        when=now - timedelta(days=3),
        service="Растяжка",
        staff="Анна",
        staff_id=102,
        upcoming=False,
    )
    past_old = _record(
        record_id=900003,
        when=now - timedelta(days=10),
        service="Силовая",
        staff="Анна",
        staff_id=102,
        upcoming=False,
    )
    return [upcoming, past_recent, past_old]


def _record(
    *,
    record_id: int,
    when: datetime,
    service: str,
    staff: str,
    staff_id: int,
    upcoming: bool,
) -> dict:
    start = when.replace(minute=0, second=0, microsecond=0)
    end = start + timedelta(minutes=55)
    iso = start.isoformat(timespec="minutes")
    return {
        "id": record_id,
        "datetime": format_datetime_short(iso),
        "date": start.date().isoformat(),
        "time": start.strftime("%H:%M"),
        "dateLabel": format_date_short(start.date().isoformat()),
        "service": service,
        "services": [{"id": record_id, "title": service}],
        "staff": staff,
        "staffId": staff_id,
        "attendance": "Подтверждено" if upcoming else "Были",
        "attendanceCode": 2 if upcoming else 1,
        "durationMinutes": 55,
        "startsAt": start.isoformat(timespec="minutes"),
        "endsAt": end.isoformat(timespec="minutes"),
        "comment": "Тестовая запись для проверки кабинета",
        "activityId": record_id,
        "isUpcoming": upcoming,
        "canCancel": False,
    }
