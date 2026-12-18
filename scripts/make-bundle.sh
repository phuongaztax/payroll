#!/usr/bin/env bash
# Tạo GÓI TRIỂN KHAI lưu về máy: đủ để dựng lại payroll trên VPS bất cứ lúc nào.
#   bash scripts/make-bundle.sh            → D:/VideWeb02/backup/payroll/payroll-bundle-<thời gian>.tar.gz
#   bash scripts/make-bundle.sh --with-db  → kèm bản sao lưu database mới nhất lấy từ VPS
# Gói CHỨA MẬT KHẨU (.env): chỉ lưu trên máy/ổ cá nhân, không gửi lên GitHub/chat.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=${BUNDLE_DIR:-/d/VideWeb02/backup/payroll}
[ -f deploy/.env ] || { echo "Thiếu deploy/.env (sao chép từ deploy/.env.example)"; exit 1; }
[ "${1:-}" = --with-db ] && bash deploy/backup-db.sh

npm run check
(cd server && npm test)
TS=$(date +%Y%m%d-%H%M); STAGE=$(mktemp -d)/payroll
mkdir -p "$STAGE/www" "$STAGE/db-backup" "$STAGE/server" "$OUT"
cp dist/Bang_luong_AZ.html "$STAGE/www/"
(cd server && cp -r Dockerfile .dockerignore package.json package-lock.json src scripts public "$STAGE/server/")
cp deploy/docker-compose.yml deploy/nginx.conf deploy/setup-server.sh deploy/.env "$STAGE/"
cp deploy/HUONG-DAN.md "$STAGE/"
LAST=$(ls -1t "$OUT"/db/*.sql.gz 2>/dev/null | head -1 || true)
[ -n "$LAST" ] && cp "$LAST" "$STAGE/db-backup/"
git rev-parse --short HEAD > "$STAGE/VERSION" 2>/dev/null || true
tar -czf "$OUT/payroll-bundle-$TS.tar.gz" -C "$(dirname "$STAGE")" payroll
rm -rf "$(dirname "$STAGE")"
echo "Đã tạo gói: $OUT/payroll-bundle-$TS.tar.gz ($(du -h "$OUT/payroll-bundle-$TS.tar.gz" | cut -f1))${LAST:+ – kèm dữ liệu $(basename "$LAST")}"
