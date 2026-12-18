/* app.js
 * Điểm khởi động: gắn sự kiện khung giao diện, nạp dữ liệu, vẽ lần đầu.
 * Luôn là script CUỐI CÙNG trong index.html.
 */
initShell();
if(sessUser()) syncBoot();   // chạy sau máy chủ đăng nhập: dữ liệu lưu trên máy chủ (ui/sync.js)
else { load(); render(); }
