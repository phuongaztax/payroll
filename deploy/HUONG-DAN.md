# Triển khai Payroll lên VPS

| Thành phần | Giá trị |
|---|---|
| VPS | azvps `42.96.2.64` (dùng chung với dự án khác), thư mục `/opt/payroll` |
| Web | container `payroll-web` (nginx) → cổng `127.0.0.1:8090`, domain `payroll.ketoan.net.vn` |
| App (đăng nhập) | container `payroll-app` (Node, mã ở `server/`): bắt đăng nhập rồi mới trả `www/Bang_luong_AZ.html`; tài khoản + phiên lưu trong DB |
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

## Tài khoản đăng nhập

| Việc | Cách làm |
|---|---|
| Lần chạy đầu | `.env` có `ADMIN_USERNAME=admin` → tự tạo chủ sở hữu. Mật khẩu tạm: `docker compose logs app \| grep "mật khẩu tạm"`. Đăng nhập xong bắt buộc đổi |
| Thêm / khóa / đặt lại mật khẩu người dùng | Đăng nhập quản trị → nút **Tài khoản** trên đầu trang (`/tai-khoan`) |
| Quên mật khẩu quản trị | `docker compose exec app node scripts/create-admin.mjs admin` (in mật khẩu tạm mới) |
| Vai trò | **Quản trị**: đủ quyền + quản lý tài khoản. **Nhân viên**: không sửa Tham số luật, không xóa công ty / xóa toàn bộ dữ liệu |

Dữ liệu bảng lương **vẫn lưu trên trình duyệt** (localStorage) của từng máy; máy chủ chỉ chặn người chưa đăng nhập. Nhớ sao lưu file `.json` định kỳ.

## Dựng lại trên server MỚI (không có repo)

1. Chép gói `payroll-bundle-*.tar.gz` lên server, giải nén: `tar -xzf payroll-bundle-*.tar.gz -C /opt`
2. `bash /opt/payroll/setup-server.sh`: tự cài Docker nếu thiếu, khởi động web + DB, khôi phục dữ liệu nếu gói có `db-backup/` và DB đang trống.
3. Trỏ domain về IP mới, cấu hình reverse proxy (Caddy/nginx) chuyển `payroll.ketoan.net.vn` → `127.0.0.1:8090`.
