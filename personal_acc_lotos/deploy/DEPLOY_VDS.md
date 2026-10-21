# Деплой API на VDS (GitHub Actions)

Фронтенд — **Vercel** (автоматически при `git push`).  
API (`personal_acc_lotos/server`) — **VDSina**, обновляется через GitHub Actions.

## Схема

```
git push main (изменения в server/)
        │
        ▼
GitHub Actions ──SSH──► VDS: git pull + pip install + systemctl restart
        │
        ▼
https://api.lotos-studio-mgn.ru/health
```

---

## Часть 1. Первичная настройка сервера (один раз)

### 1. SSH-ключ для GitHub Actions

На **вашем ПК** (PowerShell):

```powershell
ssh-keygen -t ed25519 -C "github-actions-lotos-api" -f $env:USERPROFILE\.ssh\lotos_api_deploy
```

- Публичный ключ `lotos_api_deploy.pub` → на сервер в `~/.ssh/authorized_keys` пользователя деплоя
- Приватный ключ `lotos_api_deploy` → секрет `VPS_SSH_KEY` в GitHub (весь файл, включая `BEGIN/END`)

На **сервере** (от имени пользователя, под которым будет крутиться API, например `deploy` или `root`):

```bash
mkdir -p ~/.ssh && chmod 700 ~/.ssh
nano ~/.ssh/authorized_keys   # вставить содержимое .pub
chmod 600 ~/.ssh/authorized_keys
```

Проверка с ПК:

```powershell
ssh -i $env:USERPROFILE\.ssh\lotos_api_deploy USER@IP_СЕРВЕРА
```

### 2. Доступ сервера к GitHub (для `git pull`)

**Вариант A — публичный репозиторий:** ничего дополнительно.

**Вариант B — приватный репозиторий:** на сервере [Deploy key](https://github.com/ZorinYan/lotos-studio-app/settings/keys) (read-only):

```bash
ssh-keygen -t ed25519 -C "vds-git-pull" -f ~/.ssh/lotos_git -N ""
cat ~/.ssh/lotos_git.pub   # добавить в GitHub → Settings → Deploy keys
```

```bash
# ~/.ssh/config на сервере
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/lotos_git
  IdentitiesOnly yes
```

Клонировать через SSH:

```bash
export REPO_URL=git@github.com:ZorinYan/lotos-studio-app.git
```

### 3. Файл `.env` на сервере

С ПК:

```powershell
scp personal_acc_lotos/server/.env USER@IP:/opt/lotos-studio-app/personal_acc_lotos/server/.env
```

(путь после клонирования — см. шаг 4)

### 4. Установка API

На сервере:

```bash
export REPO_DIR=/opt/lotos-studio-app
export DEPLOY_USER=deploy          # ваш пользователь
export API_PORT=8080               # порт uvicorn (nginx проксирует сюда)

git clone https://github.com/ZorinYan/lotos-studio-app.git "$REPO_DIR"
# или git@github.com:... для приватного репо

cd "$REPO_DIR"
chmod +x personal_acc_lotos/deploy/setup.sh
./personal_acc_lotos/deploy/setup.sh
```

### 5. sudo без пароля для перезапуска (если деплой не от root)

```bash
sudo visudo -f /etc/sudoers.d/lotos-api
```

```
deploy ALL=(ALL) NOPASSWD: /bin/systemctl restart lotos-api, /bin/systemctl is-active lotos-api, /bin/systemctl status lotos-api
```

Замените `deploy` на вашего пользователя.

### 6. nginx + SSL

Убедитесь, что nginx проксирует `api.lotos-studio-mgn.ru` → `http://127.0.0.1:8080` (если уже настроено — не трогайте).

---

## Часть 2. Секреты в GitHub

Репозиторий → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:

| Секрет | Пример | Обязательно |
|--------|--------|-------------|
| `VPS_HOST` | `123.45.67.89` или `api.lotos-studio-mgn.ru` | да |
| `VPS_USER` | `deploy` | да |
| `VPS_SSH_KEY` | содержимое приватного ключа | да |
| `VPS_PORT` | `22` | нет (по умолчанию 22) |
| `VPS_APP_DIR` | `/opt/lotos-studio-app` | нет (по умолчанию то же) |

---

## Часть 3. Как обновлять код

1. Меняете файлы в `personal_acc_lotos/server/`
2. Коммит + `git push origin main`
3. В GitHub → **Actions** → workflow **Deploy API to VDS**
4. Проверка: `curl https://api.lotos-studio-mgn.ru/health`

Ручной запуск: **Actions** → **Deploy API to VDS** → **Run workflow**.

Изменения только во фронте (`src/`) этот workflow **не запускают** — их подхватывает Vercel.

---

## Полезные команды на сервере

```bash
sudo systemctl status lotos-api
sudo journalctl -u lotos-api -f
bash /opt/lotos-studio-app/personal_acc_lotos/deploy/update.sh   # ручное обновление
```

---

## Частые проблемы

| Симптом | Решение |
|---------|---------|
| `Permission denied (publickey)` в Actions | Проверьте `VPS_SSH_KEY`, `VPS_USER`, `authorized_keys` на сервере |
| `git fetch` failed | Deploy key / доступ к приватному репо |
| `venv не найден` | Запустите `setup.sh` |
| `sudo: a password is required` | Настройте sudoers (шаг 5) |
| health check failed | `journalctl -u lotos-api -n 50`, проверьте `.env` и порт |
