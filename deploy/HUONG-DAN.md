# Triển khai Payroll lên VPS

| Thành phần | Giá trị |
|---|---|
| VPS | azvps `42.96.2.64` (dùng chung với dự án khác), thư mục `/opt/payroll` |
| Web | container `payroll-web` (nginx) → cổng `127.0.0.1:8090`, domain `payroll.ketoan.net.vn` |
| Database | container `payroll-db` (PostgreSQL 17) → cổng `127.0.0.1:5434`, DB `payroll` |
| Ưu tiên tài nguyên | `oom_score_adj` âm + `cpu_shares 2048`: thiếu RAM thì container khác bị tắt trước, CPU được chia gấp đôi |
| Khóa SSH | `~/.ssh/payroll_deploy` + `~/.ssh/payroll_known_hosts` |
| Mật khẩu | `deploy/.env` và `D:/VideWeb02/backup/payroll/tai-khoan.local.md` (chỉ trên máy, không commit) |

## Lệnh (chạy trên máy Windows, Git Bash, tại thư mục dự án)

| Việc | Lệnh |
|---|---|
| Tạo gói lưu về máy | `bash scripts/make-bundle.sh` (kèm dữ liệu DB: `--with-db`) |
| Đưa gói lên lại server | `bash deploy/upload-bundle.sh` (gói mới nhất) hoặc `bash deploy/upload-bundle.sh <file.tar.gz>` |
| Chỉ cập nhật giao diện web | `bash deploy/deploy.sh` |
| Sao lưu database về máy | `bash deploy/backup-db.sh` (giữ 30 bản) |
| Mở DB từ máy (DBeaver/pgAdmin) | `ssh -i ~/.ssh/payroll_deploy -L 5434:127.0.0.1:5434 root@42.96.2.64` rồi kết nối `localhost:5434` |

## Dựng lại trên server MỚI (không có repo)

1. Chép gói `payroll-bundle-*.tar.gz` lên server, giải nén: `tar -xzf payroll-bundle-*.tar.gz -C /opt`
2. `bash /opt/payroll/setup-server.sh`: tự cài Docker nếu thiếu, khởi động web + DB, khôi phục dữ liệu nếu gói có `db-backup/` và DB đang trống.
3. Trỏ domain về IP mới, cấu hình reverse proxy (Caddy/nginx) chuyển `payroll.ketoan.net.vn` → `127.0.0.1:8090`.
