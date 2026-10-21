"""Быстрая проверка связи с YClients без запуска всего API.

Запуск на сервере из папки server/:
  cd /opt/lotos-studio-app/personal_acc_lotos/server
  ./venv/bin/python scripts/smoke_yclients.py
"""

from __future__ import annotations

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SERVER_DIR))

from yclients_adapter import YClientsError, create_yclients_client  # noqa: E402


def main() -> int:
    print("==> Читаю .env и подключаюсь к YClients...")
    try:
        client = create_yclients_client()
    except Exception as exc:  # noqa: BLE001
        print("Не удалось создать клиент:", exc)
        return 1

    company_id = client.config.yclients_company_id
    print(f"Company ID: {company_id}")

    try:
        permissions = client.get_permissions()
        print("Права (permissions): ок")
        if isinstance(permissions, dict):
            keys = list(permissions.keys())[:12]
            print("  ключи ответа:", ", ".join(str(k) for k in keys))
    except YClientsError as exc:
        print("Права: ошибка —", exc)
        return 1

    try:
        payload = client._request("GET", f"/company/{company_id}/staff")  # noqa: SLF001
        data = payload.get("data") if isinstance(payload, dict) else None
        staff = data if isinstance(data, list) else []
        print(f"Сотрудники: {len(staff)} шт.")
        for person in staff[:8]:
            name = person.get("name") or person.get("title") or "?"
            sid = person.get("id", "?")
            print(f"  - [{sid}] {name}")
        if len(staff) > 8:
            print(f"  ... и ещё {len(staff) - 8}")
    except YClientsError as exc:
        print("Сотрудники: ошибка —", exc)
        return 1

    print("\nГотово: YClients отвечает, токены рабочие.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
