#!/usr/bin/env bash
# Sao lưu database payroll từ VPS về máy: D:/VideWeb02/backup/payroll/db/payroll-<thời gian>.sql.gz
# Giữ 30 bản mới nhất.
set -euo pipefail
OUT=${BUNDLE_DIR:-/d/VideWeb02/backup/payroll}/db
HOST=${VPS_HOST:-root@42.96.2.64}
O=(-i "$HOME/.ssh/payroll_deploy" -o UserKnownHostsFile="$HOME/.ssh/payroll_known_hosts")
mkdir -p "$OUT"; F="$OUT/payroll-$(date +%Y%m%d-%H%M).sql.gz"
ssh "${O[@]}" "$HOST" 'cd /opt/payroll && set -a && . ./.env && set +a && docker exec payroll-db pg_dump --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB" | gzip' > "$F"
[ -s "$F" ] || { rm -f "$F"; echo "Sao lưu thất bại"; exit 1; }
ls -1t "$OUT"/*.sql.gz | tail -n +31 | xargs -r rm --
echo "Đã sao lưu: $F ($(du -h "$F" | cut -f1))"
