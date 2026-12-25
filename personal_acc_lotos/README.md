# Lotos VK Mini App

Личный кабинет клиента студии Lotos для ВКонтакте.

**Полная инструкция по клонированию и запуску на новом ПК:** [README в корне репозитория](../README.md)

## Быстрый старт

```powershell
copy .env.example .env
# заполните YCLIENTS_PARTNER_TOKEN и YCLIENTS_USER_TOKEN

.\scripts\setup-dev.ps1

# терминал 1
npm run dev:api

# терминал 2
npm run dev
```

## Скрипты

| Команда | Описание |
|---------|----------|
| `npm run dev` | Фронтенд http://localhost:5173 |
| `npm run dev:api` | API http://127.0.0.1:8081 (прокси из Vite) |
| `npm run dev:api:fresh` | Остановить старый API и запустить заново |
| `npm run dev:mobile` | Фронт с `--host` для телефона в Wi‑Fi |
| `npm run build` | Сборка в `dist/` |

## Деплой

- Фронт: Vercel (`vercel.json`)
- API: Render (`render.yaml`)

На Free Render API не засыпает за счёт: встроенного keep-alive (`keepalive.py`) и GitHub Actions (`.github/workflows/render-keepalive.yml`). Раз в сутки тот же механизм делает `/health?db=true`, чтобы бесплатный Supabase не ставил проект на паузу.

## Авторизация

Вход: телефон → пароль. При первом входе пароль задаётся сразу после проверки номера в YClients. Сброс пароля тоже идёт через установку нового пароля. `authenticated` только при телефоне и `password_hash` в БД.

На Render задайте `VK_APP_SECRET` (защищённый ключ мини-приложения) и при необходимости `VK_GROUP_TOKEN`. Локально: `SKIP_VK_SIGN=true` в `.env`.
