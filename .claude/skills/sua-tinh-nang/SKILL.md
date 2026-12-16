---
name: sua-tinh-nang
description: Quy trình sửa lỗi hoặc sửa tính năng trong Bảng Lương AZ mà không gây hồi quy. Dùng khi người dùng yêu cầu sửa, thêm, đổi một chức năng, công thức hay giao diện của phần mềm bảng lương.
---

# Sửa tính năng an toàn

1. **Xác định module**: tra bảng "Bản đồ module" trong `CLAUDE.md`. Chỉ đọc file đó. Cần biết ai gọi một hàm thì `grep` tên hàm trong `src/js` (nhớ cả chuỗi `onclick="..."`), không đọc toàn bộ dự án.
2. **Đọc trước khi sửa**: header của file ghi phụ thuộc. Vùng `engine/` và `features/import/` có `CLAUDE.md` riêng, phải đọc.
3. **Sửa tối thiểu**: không đổi tên hàm hay field dữ liệu, không format lại code không liên quan.
4. **Test**: hook tự chạy `node tests/run.js` sau mỗi lần sửa. Đọc kết quả:
   - ✓ khớp: thay đổi không ảnh hưởng hành vi cũ đã được bảo vệ.
   - ✗ lệch ở chỗ **không định đổi**: đó là hồi quy, sửa lại code.
   - ✗ lệch **đúng chỗ định đổi**: liệt kê các khác biệt cho người dùng, chờ đồng ý rồi mới `node tests/run.js --update`.
5. **Hành vi mới chưa có test**: thêm mục kiểm tra vào `collect()` trong `tests/harness.js` (dùng dữ liệu mẫu cố định), chạy `--update` sau khi người dùng đồng ý.
6. **Phần Excel (XLSX) không có test tự động**: nhờ người dùng thử trên trình duyệt (`src/index.html`), hoặc tự kiểm bằng Chrome headless nếu có.
7. **Kết thúc**: `npm run check`, rồi báo cho người dùng: file đã sửa, kết quả test, bản phát hành `dist/Bang_luong_AZ.html` đã build lại.
