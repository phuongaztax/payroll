# Bảng Lương AZ

Phần mềm lập bảng lương – BHXH – thuế TNCN (luật VN 2026) cho nhiều doanh nghiệp. Chạy hoàn toàn trên trình duyệt, dữ liệu lưu `localStorage`, không có server. Thư viện ngoài duy nhất: SheetJS (XLSX) qua CDN.

## Lệnh

| Lệnh | Việc |
|---|---|
| `node tests/run.js` (`npm test`) | Test hồi quy: so mọi kết quả với ảnh chuẩn `tests/golden/baseline.json`. ~0,1 giây |
| `node scripts/build.js` (`npm run build`) | Gộp `src/` → **`dist/Bang_luong_AZ.html`** (1 file, bản phát hành) |
| `npm run check` | test `src/` → build → test lại trên bản `dist/` |
| `npm run serve` | Máy chủ local: http://localhost:5173/src/index.html (bản build: `/dist/Bang_luong_AZ.html`) |
| Mở `src/index.html` trong trình duyệt | Chạy bản phát triển (nhiều file, mở bằng `file://` vẫn chạy) |

Máy chủ đăng nhập (chỉ dùng khi triển khai lên VPS, thư mục `server/`, Node ESM + PostgreSQL, có `node_modules` riêng): `cd server && npm test` (phần luồng HTTP cần `TEST_DATABASE_URL` trỏ tới DB test trống). Máy chủ chèn `window.__PAY` vào app; `src/js/ui/session.js` đọc nó để ẩn chức năng theo vai trò. Không có máy chủ thì app coi như quản trị.

Có máy chủ thì **dữ liệu lưu trên PostgreSQL** (`server/src/store.mjs`: bảng `companies` mỗi công ty 1 bản ghi JSON có `version`, `app_state` tham số luật, `company_backups` bản sao hằng ngày 30 ngày). `src/js/ui/sync.js` tải `GET /api/data` lúc mở app, `save()` (qua `saveHook`) đẩy công ty đã đổi bằng `PUT /api/companies/:id` (sai phiên bản → 409, tải lại bản máy chủ). localStorage chỉ giữ trạng thái màn hình (`azPayroll.ui`). Không có máy chủ: lưu cả `S` vào localStorage như cũ.

Hook `.claude/hooks/after-edit.js` **tự chạy test + build** sau mỗi lần Edit/Write vào `src/`, `tests/`, `scripts/`. Hook báo lỗi thì sửa ngay trước khi làm tiếp.

## Kiến trúc

- JavaScript thuần, **script cổ điển (không phải ES module)**, nạp lần lượt bằng `<script src>` theo thứ tự trong `src/index.html`. Đây là **nguồn duy nhất** về thứ tự nạp: build và test đều đọc từ đó.
- Các file dùng chung phạm vi toàn cục: `function`, `const`, `let` ở cấp cao nhất của file này dùng được ở file khác. **Không trùng tên** giữa các file (trùng `const`/`let` sẽ làm hỏng cả trang).
- HTML dùng `onclick="tenHam()"` nên **tên hàm là API công khai**. Đổi tên hàm thì phải `grep` cả chuỗi HTML trong mọi file.
- Không có code chạy ngay khi nạp file, ngoại trừ `js/app.js` (luôn nạp cuối): `initShell(); load(); render();`.
- Lớp phụ thuộc, chỉ được gọi xuống lớp dưới: `core` → `engine` → `ui` → `features` → `app.js`
  - `core/`, `engine/`: **không chạm DOM** (trừ `$` và `toast` khai ở `core/utils`, `ui/shell`). Đây là phần tính toán, được test kỹ nhất.
  - `features/*`: mỗi tab một module. Tab này không sửa dữ liệu nội bộ của tab khác; gọi chéo chỉ qua hàm công khai (vd. nút trên Bảng lương gọi `syncTimesheet()` của Chấm công).

## Bản đồ module: muốn sửa gì thì mở file nào

**Chỉ đọc và sửa file liên quan.** Không cần đọc cả dự án.

| Muốn sửa | File |
|---|---|
| Công thức lương, tăng ca, BH, thuế TNCN, thực lĩnh | `src/js/engine/calc.js` (`calc`) |
| Biểu thuế lũy tiến, tham số theo kỳ (`P`), loại HĐ → cách tính thuế | `src/js/engine/law.js` |
| Công chuẩn, kỳ lương, dòng bảng lương mới | `src/js/engine/period.js` |
| Lấy/tạo kỳ lương, snapshot khi chốt, cộng tổng | `src/js/engine/payroll-store.js` |
| Mức luật mặc định (giảm trừ, LTT vùng, tỷ lệ BH), danh mục khoản mặc định, field NV mới | `src/js/core/defaults.js` |
| Danh mục loại HĐ, hình thức lương, ký hiệu chấm công | `src/js/core/constants.js` |
| Định dạng/parse tiền, escape HTML | `src/js/core/utils.js` |
| Lưu/đọc localStorage, cấu trúc state `S` | `src/js/core/state.js` |
| Công ty mẫu dùng thử | `src/js/core/sample-data.js` |
| Header, danh sách tab, `render()`, modal, toast | `src/js/ui/shell.js` |
| Tab Bảng lương: cột, ô nhập, dòng tổng | `src/js/features/payroll/view.js` |
| Lập kỳ, chép kỳ trước, chốt/mở chốt | `src/js/features/payroll/actions.js` |
| Xuất Excel bảng lương + sheet BH | `src/js/features/payroll/export.js` |
| Chấm công | `src/js/features/timesheet.js` |
| Nhân viên (form, nhập/xuất Excel) | `src/js/features/employees.js` |
| Phiếu lương | `src/js/features/slips.js` |
| Báo cáo thuế, quyết toán năm | `src/js/features/reports.js` |
| Màn "Chọn công ty để làm việc" (danh sách khách hàng, mở khi khởi động, nút ☰ Khách hàng) | `src/js/features/clients.js` |
| Thiết lập công ty, danh mục khoản, sản phẩm | `src/js/features/company.js` |
| Tab Tham số luật | `src/js/features/settings.js` |
| Sao lưu, khôi phục, xóa dữ liệu, lấy lại bản sao hằng ngày trên máy chủ (quản trị) | `src/js/features/data.js` |
| Bút toán lương, chi phí theo bộ phận, danh sách chuyển khoản (tính) | `src/js/engine/journal.js` |
| Tab Hạch toán & chi trả (giao diện, xuất Excel, thiết lập TK `c.acct`) | `src/js/features/accounting.js` |
| So sánh bảng lương 2 kỳ (tính / nút "So với tháng trước") | `src/js/engine/compare.js`, `src/js/features/payroll/compare.js` |
| Chứng từ khấu trừ thuế TNCN (bản in) | `src/js/features/taxcert.js` |
| Công ty mẫu theo loại hình DN (12 tháng 2026) | `src/js/features/samples.js` |
| Kiểm tra bảng lương mẫu DN (import) | `src/js/features/import/*` (xem `src/js/features/import/CLAUDE.md`) |
| Giao diện, màu sắc (biến màu thương hiệu ở `:root` đầu `base.css`: cam `--g1/--g2`, xanh `--navy`) | `src/css/base.css`, `components.css`, `print.css` |
| Logo, favicon | `src/assets/` (khai ở header `src/index.html`; build tự nhúng thành data URI) |

## Mô hình dữ liệu (`S`, khóa localStorage `azPayroll.v1`)

```
S = { settings, companies[], cur, per:'YYYY-MM', tab, rep?, tol? }
settings  = { selfDed, depDed, brackets[[đến, %]], params[{from, ref, anCa, vangLai, min{I..IV}}], nld{}, dn{}, otFull, flat, nonres, floorMin, unionRate }
company   = { id, name, mst, region, stdMode, stdDays, kpcd, tnld, items[], products[], employees[], payrolls{per}, timesheets{per}, templates[] }
payrolls[per] = { rows{empId: row}, locked, snap? }   // đã chốt: đọc từ snap, KHÔNG tính lại
```

Đổi cấu trúc `S` sẽ làm hỏng dữ liệu cũ của người dùng và file sao lưu `.json`. Chỉ **thêm** field kèm giá trị mặc định, không đổi tên hoặc xóa field. Nếu buộc phải đổi thì viết hàm chuyển đổi trong `load()`/`load2()`.

## Quy tắc tránh hồi quy (bắt buộc)

1. **Phạm vi nhỏ nhất**: chỉ sửa module trong bản đồ trên. Không "tiện tay" format lại hay đổi tên ở file khác.
2. **Sau khi sửa phải chạy `node tests/run.js`** (hook đã tự chạy). Báo kết quả cho người dùng.
3. **Test báo lệch thì mặc định là lỗi.** Chỉ khi thay đổi là cố ý (đổi luật, đổi giao diện) mới được ghi lại ảnh chuẩn:
   nêu rõ cho người dùng những gì đổi, chờ họ đồng ý, rồi chạy `node tests/run.js --update`. Không bao giờ tự update để test "xanh".
4. **Tính năng mới** cần thêm kiểm tra vào `collect()` trong `tests/harness.js`, rồi update ảnh chuẩn (có xác nhận).
5. **Thêm module mới**: tạo file kèm header (tên, mục đích, phụ thuộc), khai `<script src>` vào đúng nhóm trong `src/index.html`, chạy `npm run check`.
6. **Không sửa tay** `dist/` (sinh tự động), `_archive/` (bản gốc trước khi tái cấu trúc) hay `tests/golden/` (chỉ đổi qua `--update`).
7. Số tiền luôn làm tròn bằng `R()`; parse ô nhập bằng `pm()` (tiền) / `pq()` (số lượng, có thập phân dấu phẩy). Chuỗi người dùng nhập đưa vào HTML phải qua `esc()`.

## Lưu ý

- Ngôn ngữ giao diện và chú thích: tiếng Việt.
- Thư viện XLSX tải từ CDN: hàm Excel phải gọi `needX()` trước. Test không nạp XLSX nên phần đọc/ghi Excel (parseSheet, export*) **không có test tự động**. Sửa phần này thì kiểm tra tay trong trình duyệt (dùng "Dùng file thử" ở tab Nhập & kiểm tra mẫu DN).
- Kỳ đã **chốt** (`locked`) dùng `snap`, nên đổi công thức không làm thay đổi kỳ đã chốt. Đây là thiết kế có chủ đích.
