#!/usr/bin/env bash
# Đẩy bản build lên VPS và khởi động lại container.
# Dùng: bash deploy/deploy.sh   (cần khóa ~/.ssh/payroll_deploy)
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=${VPS_HOST:-root@42.96.2.64}
SSH="ssh -i $HOME/.ssh/payroll_deploy -o UserKnownHostsFile=$HOME/.ssh/payroll_known_hosts"
npm run check
$SSH "$HOST" "mkdir -p /opt/payroll/www && test -f /opt/payroll/.env || { echo 'Thiếu /opt/payroll/.env'; exit 1; }"
scp -i "$HOME/.ssh/payroll_deploy" -o UserKnownHostsFile="$HOME/.ssh/payroll_known_hosts" \
  deploy/docker-compose.yml deploy/nginx.conf "$HOST:/opt/payroll/"
scp -i "$HOME/.ssh/payroll_deploy" -o UserKnownHostsFile="$HOME/.ssh/payroll_known_hosts" \
  dist/Bang_luong_AZ.html "$HOST:/opt/payroll/www/Bang_luong_AZ.html"
$SSH "$HOST" "cd /opt/payroll && docker compose up -d && docker compose ps"
