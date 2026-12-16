# features/import/: Nhập & kiểm tra bảng lương mẫu doanh nghiệp

Luồng xử lý: `view.js` (tải file → `impAddBuf` → gán mẫu) → `parser.js` (`parseSheet`: dò tiêu đề 1-2 tầng, ô gộp) → `rules.js` (`guessRole`: đoán vai trò cột theo tiêu đề đã bỏ dấu `nz()`) → `reader.js` (`readRows` theo mẫu, ghép người bằng `keyOf`) → `check.js` (`impRun`/`impCalc`: tính lại, so với số DN, suy nguyên nhân) → `result.js` (bảng kết quả, xuất báo cáo) / `export-formula.js` (ghi công thức Excel chuẩn).

- Phiên làm việc nằm trong biến toàn cục `IMP` (`view.js`), không lưu localStorage. Mẫu cột lưu ở `company.templates`.
- Thêm vai trò cột mới: khai ở `ROLES` (và `AMOUNT_ROLES`/`CHECK_FIELDS` nếu là số tiền hoặc cột kiểm tra), thêm regex vào `GUESS`. **Thứ tự regex trong `GUESS` quan trọng**: luật đầu tiên khớp sẽ thắng.
- `impCalc` lặp lại quy tắc của `engine/calc.js`. Đổi luật thì sửa cả hai nơi và cả `export-formula.js`.
- Có test: `guessRole`, `isNumLike`, `simSig`, `impCalc`. **Không có test** (cần XLSX): `parseSheet`, `readRows`, `export-formula`, `demo`. Sửa các phần này thì kiểm tra tay bằng nút "Dùng file thử (có lỗi cố ý)": đủ 6 người, mỗi người có đúng lỗi cố ý được nêu trong `demo.js`.
