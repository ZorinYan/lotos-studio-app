"""Хелперы отображения данных YClients для API (без VK-текстов)."""


STATUS_ICONS = {
    "активирован": "✅",
    "активен": "✅",
    "выпущен": "🟡",
    "просрочен": "⏳",
    "закончился": "⏳",
    "заморожен": "❄️",
}


def status_icon(status_title: str) -> str:
    lowered = status_title.lower()
    for key, icon in STATUS_ICONS.items():
        if key in lowered:
            return icon
    return "▫️"


def client_name(profile: dict) -> str:
    parts = [
        profile.get("name", ""),
        profile.get("surname", ""),
        profile.get("patronymic", ""),
    ]
    name = " ".join(part for part in parts if part).strip()
    return name or "Клиент"


def service_titles(record: dict) -> str:
    services = record.get("services", [])
    if not services:
        return "Занятие"
    return ", ".join(item.get("title", "Услуга") for item in services)


def staff_name(record: dict) -> str:
    staff = record.get("staff", {})
    return staff.get("name") or staff.get("specialization") or "—"
