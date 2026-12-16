---
name: them-module
description: Thêm file JS/CSS mới (module, tab mới) vào Bảng Lương AZ đúng cấu trúc và thứ tự nạp.
---

# Thêm module mới

1. Chọn lớp: `core/` (dữ liệu, tiện ích), `engine/` (tính toán thuần, không DOM), `ui/` (khung chung), `features/<tab>` (một tab hoặc chức năng).
2. Tạo file, mở đầu bằng header:
   ```js
   /* features/ten-module.js
    * Mục đích ngắn gọn.
    * Phụ thuộc: các module dùng tới
    */
   ```
3. Chỉ khai `function`/`const`/`let`. **Không chạy code khi nạp file.** Đăng ký sự kiện trong hàm `vXxx()` của tab hoặc trong `initShell()`.
4. `grep` để chắc chắn tên mới chưa tồn tại ở cấp cao nhất của file nào khác (các file dùng chung phạm vi toàn cục).
5. Khai `<script src="js/...">` vào đúng nhóm trong `src/index.html`, trước `js/app.js`. CSS thì khai `<link rel="stylesheet">`.
6. Tab mới: thêm `[key, 'Tên']` vào `TABS` và `key: vXxx` vào bảng điều phối trong `render()` (`ui/shell.js`).
7. Thêm một dòng vào bảng "Bản đồ module" trong `CLAUDE.md`.
8. `npm run check`. Tab mới làm đổi `header.tabs` trong ảnh chuẩn: báo người dùng rồi `--update`.
