"""Добавляет в sys.path локальную библиотеку server/lib."""

import sys
from pathlib import Path

_SERVER_DIR = Path(__file__).resolve().parent
_LIB_DIR = _SERVER_DIR / "lib"

_configured = False


def ensure_lib_path() -> None:
    global _configured
    if _configured:
        return

    if not _LIB_DIR.is_dir():
        raise RuntimeError(
            f"Не найдена библиотека {_LIB_DIR}. "
            "Ожидается personal_acc_lotos/server/lib."
        )

    path = str(_LIB_DIR)
    if path not in sys.path:
        sys.path.append(path)
    _configured = True
