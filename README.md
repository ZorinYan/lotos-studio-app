# Lotos Studio App

VK Mini App — личный кабинет клиента студии **Lotos** (React + FastAPI + YClients).

Код приложения: `personal_acc_lotos/`. Общая логика YClients лежит в `personal_acc_lotos/server/lib/`.

## Требования

- **Node.js** 20+ и npm
- **Python** 3.12+
- Токены **YClients** (partner + user)

## Быстрый старт

### 1. Клонировать репозиторий

```bash
git clone https://github.com/ZorinYan/lotos-studio-app.git
cd lotos-studio-app
```

### 2. Настроить переменные окружения

```powershell
cd personal_acc_lotos
copy .env.example .env
```

Заполните в `.env`:

- `YCLIENTS_PARTNER_TOKEN`
- `YCLIENTS_USER_TOKEN`
- при необходимости `YCLIENTS_COMPANY_ID`, `STUDIO_NAME`

Получить user token:

```powershell
cd server
# в .env: YCLIENTS_PARTNER_TOKEN, YCLIENTS_LOGIN, YCLIENTS_PASSWORD
python scripts/get_user_token.py
python scripts/check_permissions.py
```

> API читает `personal_acc_lotos/.env`. Отдельный `server/.env` не обязателен.

### 3. Установить зависимости

```powershell
cd personal_acc_lotos
.\scripts\setup-dev.ps1
# или: npm install && pip install -r server/requirements.txt
```

### 4. Запустить разработку

Из папки `personal_acc_lotos` (два терминала) или из корня:

```powershell
npm run dev:api   # API http://127.0.0.1:8081
npm run dev       # фронт http://localhost:5173
```

Проверка API: http://127.0.0.1:8081/health → `{"status":"ok"}`

### Локальная разработка без VK

В `.env`:

```
VITE_SKIP_VK_BRIDGE=true
VITE_DEV_VK_USER_ID=230959721
DEV_SKIP_OTP=true
```

- `DEV_SKIP_OTP=true` — ваш VK id входит только по телефону (без OTP).
- `DEV_SKIP_OTP=false` — полный OTP-флоу для теста (код в логе / на экране).

## Структура

```
personal_acc_lotos/
├── src/                 # React + VK Bridge + VKUI
├── server/              # FastAPI
│   ├── lib/             # YClients-клиент, utils, cabinet
│   ├── scripts/         # токены, миграции, smoke
│   └── main.py
├── deploy/              # VDS (systemd)
├── package.json
└── .env.example
```

## Сборка и деплой

```powershell
cd personal_acc_lotos
npm run build
```

- **Фронт** — Vercel (`vercel.json`)
- **API** — Render (`render.yaml`) или VDS (`deploy/`)

## Частые проблемы

| Симптом | Решение |
|---------|---------|
| `ECONNREFUSED 127.0.0.1:8081` | Сначала `npm run dev:api`, потом `npm run dev` |
| `No module named uvicorn` | `pip install -r server/requirements.txt` |
| Ошибка токенов YClients | Проверьте `.env`; `python scripts/check_permissions.py` |
