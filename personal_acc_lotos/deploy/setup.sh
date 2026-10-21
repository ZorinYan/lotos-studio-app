#!/bin/bash
# Первичная установка API на VDS (один раз). Дальше — git push + GitHub Actions.
set -euo pipefail

REPO_DIR="${REPO_DIR:-/opt/lotos-studio-app}"
DEPLOY_USER="${DEPLOY_USER:-$(whoami)}"
SERVICE_NAME="${SERVICE_NAME:-lotos-api}"
API_PORT="${API_PORT:-8080}"
REPO_URL="${REPO_URL:-https://github.com/ZorinYan/lotos-studio-app.git}"
BRANCH="${BRANCH:-main}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Системные пакеты..."
sudo apt-get update -qq
sudo apt-get install -y git python3 python3-venv python3-pip curl

if [ ! -d "$REPO_DIR/.git" ]; then
  echo "==> Клонирование $REPO_URL -> $REPO_DIR"
  sudo mkdir -p "$(dirname "$REPO_DIR")"
  sudo git clone --branch "$BRANCH" "$REPO_URL" "$REPO_DIR"
  sudo chown -R "$DEPLOY_USER:$DEPLOY_USER" "$REPO_DIR"
fi

cd "$REPO_DIR"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH" || true

SERVER_DIR="$REPO_DIR/personal_acc_lotos/server"
ENV_FILE="$SERVER_DIR/.env"

if [ ! -f "$ENV_FILE" ]; then
  echo ""
  echo "ОШИБКА: нет $ENV_FILE"
  echo "Скопируйте .env с Render/локальной машины:"
  echo "  scp personal_acc_lotos/server/.env USER@SERVER:$ENV_FILE"
  exit 1
fi

echo "==> Python venv..."
python3 -m venv "$SERVER_DIR/venv"
"$SERVER_DIR/venv/bin/pip" install --upgrade pip -q
"$SERVER_DIR/venv/bin/pip" install -r "$SERVER_DIR/requirements.txt" -q

echo "==> systemd: $SERVICE_NAME"
sed \
  -e "s|@REPO_DIR@|$REPO_DIR|g" \
  -e "s|@DEPLOY_USER@|$DEPLOY_USER|g" \
  -e "s|@API_PORT@|$API_PORT|g" \
  "$SCRIPT_DIR/lotos-api.service" | sudo tee "/etc/systemd/system/${SERVICE_NAME}.service" >/dev/null

sudo systemctl daemon-reload
sudo systemctl enable "$SERVICE_NAME"
sudo systemctl restart "$SERVICE_NAME"

sleep 2
sudo systemctl status "$SERVICE_NAME" --no-pager
curl -fsS "http://127.0.0.1:${API_PORT}/health" && echo ""

echo ""
echo "Готово. Дальше деплой: git push в main (папка server/) -> GitHub Actions."
echo "Логи: journalctl -u $SERVICE_NAME -f"
