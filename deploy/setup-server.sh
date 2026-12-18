#!/usr/bin/env bash
# CHẠY TRÊN VPS, trong thư mục đã giải nén gói (mặc định /opt/payroll).
# Cài Docker nếu thiếu → khởi động web + app (đăng nhập) + PostgreSQL → khôi phục dữ liệu nếu gói có bản sao lưu.
# Chạy lại nhiều lần vẫn an toàn (không xóa dữ liệu đang có).
set -euo pipefail
cd "$(dirname "$0")"
[ "$(id -u)" = 0 ] || { echo "Cần chạy bằng root"; exit 1; }
[ -f .env ] || { echo "Thiếu file .env"; exit 1; }
chmod 600 .env

if ! command -v docker >/dev/null; then
  echo ">> Cài Docker"; curl -fsSL https://get.docker.com | sh
fi
docker compose version >/dev/null

echo ">> Khởi động container payroll"
docker compose up -d --build
for i in $(seq 1 30); do
  [ "$(docker inspect -f '{{.State.Health.Status}}' payroll-db 2>/dev/null)" = healthy ] && break; sleep 2
done
set -a; . ./.env; set +a

# Khôi phục: chỉ khi gói có bản sao lưu VÀ database đang trống (không ghi đè dữ liệu thật)
DUMP=$(ls -1t db-backup/*.sql.gz 2>/dev/null | head -1 || true)
if [ -n "$DUMP" ]; then
  N=$(docker exec payroll-db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "select count(*) from information_schema.tables where table_schema='public'")
  if [ "$N" = 0 ]; then echo ">> Khôi phục dữ liệu từ $DUMP"; gunzip -c "$DUMP" | docker exec -i payroll-db psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"
  else echo ">> Database đã có $N bảng → BỎ QUA khôi phục (tránh ghi đè). Muốn khôi phục thì xóa dữ liệu trước."; fi
fi

docker compose ps
curl -fsS "http://127.0.0.1:${WEB_PORT:-8090}/health" && echo ">> Web OK: cổng ${WEB_PORT:-8090}"
docker compose logs app | grep -i "mật khẩu tạm" && echo ">> Đăng nhập lần đầu bằng mật khẩu tạm trên (bắt buộc đổi)" || true
