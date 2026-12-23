"""Персональные слоты для главной: любимый тренер, прошлая запись или ближайшие свободные."""

from __future__ import annotations

from _lib_path import ensure_lib_path
from rebook_api import _bookable_activities, _resolve_booking_prefs
from schedule_api import _serialize_activity

ensure_lib_path()

from utils import user_prefs  # noqa: E402
from utils.dates import studio_now  # noqa: E402
from yclients.client import YClientsClient  # noqa: E402

FOR_YOU_LIMIT = 4


def build_studio_route_url(config) -> str | None:
    latitude = getattr(config, "studio_latitude", None)
    longitude = getattr(config, "studio_longitude", None)
    address = (getattr(config, "studio_address", None) or "").strip()
    if latitude is not None and longitude is not None:
        return f"https://yandex.ru/maps/?rtext=~{latitude},{longitude}&rtt=auto"
    if address:
        from urllib.parse import quote

        return f"https://yandex.ru/maps/?text={quote(address)}"
    return None


def _future_bookable(activities: list[dict]) -> list[dict]:
    now = studio_now()
    future: list[tuple] = []
    for activity in activities:
        dt = YClientsClient._parse_activity_datetime(activity)
        if not dt or dt < now:
            continue
        future.append((dt, activity))
    future.sort(key=lambda item: item[0])
    return [activity for _, activity in future]


def _exclude_booked(activities: list[dict], booked_ids: set[int]) -> list[dict]:
    if not booked_ids:
        return activities
    kept: list[dict] = []
    for activity in activities:
        raw_id = activity.get("id")
        try:
            activity_id = int(raw_id)
        except (TypeError, ValueError):
            kept.append(activity)
            continue
        if activity_id not in booked_ids:
            kept.append(activity)
    return kept


def _serialize_classes(activities: list[dict]) -> list[dict]:
    classes: list[dict] = []
    for activity in activities:
        item = _serialize_activity(activity)
        if item:
            classes.append(item)
        if len(classes) >= FOR_YOU_LIMIT:
            break
    return classes


def _booked_activity_ids(upcoming_records: list[dict]) -> set[int]:
    ids: set[int] = set()
    for record in upcoming_records:
        raw = record.get("activity_id")
        try:
            activity_id = int(raw)
        except (TypeError, ValueError):
            continue
        if activity_id > 0:
            ids.add(activity_id)
    return ids


def _payload(source: str, title: str, subtitle: str, classes: list[dict]) -> dict:
    return {
        "source": source,
        "title": title,
        "subtitle": subtitle,
        "classes": classes,
    }


def build_for_you(
    vk_user_id: int,
    phone: str,
    yclients,
    *,
    upcoming_records: list[dict] | None = None,
    recent_visits: list[dict] | None = None,
    use_cache: bool = True,
) -> dict:
    empty = _payload("none", "Для вас", "Ближайшие свободные", [])
    try:
        activities = _future_bookable(
            _bookable_activities(yclients, use_cache=use_cache)
        )
    except Exception:
        return empty

    booked_ids = _booked_activity_ids(upcoming_records or [])
    activities = _exclude_booked(activities, booked_ids)

    favorite = user_prefs.get_favorite_staff(vk_user_id)
    if favorite:
        matched = YClientsClient.filter_activities_by_staff(activities, favorite["id"])
        classes = _serialize_classes(matched)
        if classes:
            return _payload(
                "favorite_trainer",
                "Для вас",
                f"Ваш тренер · {favorite['name']}",
                classes,
            )

    prefs = None
    try:
        prefs = _resolve_booking_prefs(
            vk_user_id,
            phone,
            yclients,
            recent_visits=recent_visits,
        )
    except Exception:
        prefs = None

    if prefs:
        matched = yclients.filter_activities_like_booking(
            activities,
            staff_id=prefs["staff_id"],
            service_title=prefs["service_title"],
            service_id=prefs.get("service_id"),
        )
        classes = _serialize_classes(matched)
        if classes:
            subtitle = "Как в прошлый раз"
            details = " · ".join(
                part for part in (prefs.get("service_title"), prefs.get("staff_name")) if part
            )
            if details:
                subtitle = f"{subtitle} · {details}"
            return _payload("last_booking", "Для вас", subtitle, classes)

    classes = _serialize_classes(activities)
    if classes:
        return _payload("nearest", "Для вас", "Ближайшие свободные", classes)
    return empty
