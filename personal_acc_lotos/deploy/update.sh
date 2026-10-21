#!/bin/bash
# Обновление API после git push (GitHub Actions или вручную по SSH).
set -euo pipefail

REPO_DIR="${REPO_DIR:-/opt/lotos-studio-app}"
SERVICE_NAME="${SERVICE_NAME:-lotos-api}"
BRANCH="${BRANCH:-main}"
API_PORT="${API_PORT:-8080}"

cd "$REPO_DIR"

echo "==> git fetch origin $BRANCH"
git fetch origin "$BRANCH"
git reset --hard "origin/$BRANCH"

VENV="$REPO_DIR/personal_acc_lotos/server/venv"
REQ="$REPO_DIR/personal_acc_lotos/server/requirements.txt"

if [ ! -x "$VENV/bin/pip" ]; then
  echo "ОШИБКА: venv не найден: $VENV"
  echo "Сначала выполните: ./personal_acc_lotos/deploy/setup.sh"
  exit 1
fi

echo "==> pip install"
"$VENV/bin/pip" install -r "$REQ" -q

echo "==> restart $SERVICE_NAME"
sudo systemctl restart "$SERVICE_NAME"
sleep 2
sudo systemctl is-active --quiet "$SERVICE_NAME"

echo "==> health check"
curl -fsS "http://127.0.0.1:${API_PORT}/health" >/dev/null
echo ""
echo "Deploy OK: $(git rev-parse --short HEAD)"
