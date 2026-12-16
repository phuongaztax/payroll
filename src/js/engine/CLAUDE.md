# engine/: lõi tính lương (vùng rủi ro cao nhất)

- Hàm ở đây là hàm thuần: nhận `(c, e, r, per)`, đọc `S.settings`, **không chạm DOM, không gọi `save()`/`render()`**.
- `calc()` trả object `k` với các field (`main, ot, night, otTotal, items, allow, kpi, comm, gross, exempt, otEx, tnct, bhBase, baseXH, baseTN, nBHXH, nBHYT, nBHTN, bhNLD, dBHXH, dBHYT, dBHTN, bhDN, kpcd, union, method, giamTru, charity, tntt, tax, note, advance, ded, net, deps`) được dùng ở:
  `features/payroll/view.js` (outCells, dòng tổng), `payroll/export.js`, `slips.js`, `reports.js` (aggregate), `payroll-store.js` (sumLines).
  **Đổi tên hoặc xóa field thì phải sửa mọi nơi trên.** Thêm field thì an toàn.
- Tham số luật lấy theo kỳ bằng `P(per)`. Không hard-code mức tiền: thêm vào `defSettings()` (`core/defaults.js`) và tab `features/settings.js`.
- Logic BH/thuế được lặp lại có chủ đích ở `features/import/check.js` (`impCalc`) và `features/import/export-formula.js` (công thức Excel). Đổi quy tắc tính ở đây thì **phải đồng bộ cả hai nơi đó**.
- Sửa xong: `node tests/run.js`. Lệch ở `payroll_*`, `calc_variants`, `progTax` nghĩa là kết quả tính đã đổi.
