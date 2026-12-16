/* core/constants.js
 * Hằng số danh mục: loại HĐ, hình thức lương, phương pháp thuế, ký hiệu chấm công.
 * Phụ thuộc: không
 */
/* ================= DỮ LIỆU & THAM SỐ ================= */
const LS = 'azPayroll.v1';
const CONTRACTS = {
  khongxdth:{t:'HĐLĐ không xác định thời hạn', bh:true, tax:'prog'},
  xdth:{t:'HĐLĐ xác định thời hạn (≥ 3 tháng)', bh:true, tax:'prog'},
  duoi3:{t:'HĐLĐ dưới 3 tháng / thời vụ', bh:true, tax:'flat'},
  thuviec:{t:'Thử việc (HĐ thử việc riêng)', bh:false, tax:'flat'},
  ctv:{t:'Cộng tác viên / HĐ dịch vụ', bh:false, tax:'flat'},
  khongcutru:{t:'Cá nhân không cư trú', bh:false, tax:'nonres'}
};
const PAYTYPES = {month:'Theo tháng (ngày công)', hour:'Theo giờ', product:'Theo sản phẩm', khoan:'Khoán / thù lao'};
const TAXM = {auto:'Tự động theo loại HĐ', prog:'Lũy tiến từng phần', flat:'Khấu trừ 10%', nonres:'Không cư trú 20%', none:'Không khấu trừ'};
const TAXKIND = {full:'Chịu thuế toàn bộ', exempt:'Miễn thuế toàn bộ', cap:'Miễn thuế có mức trần', anca:'Ăn ca (miễn theo mức luật định)'};
const TS_CODES = ['', 'X', 'N', 'P', 'L', 'O', 'K'];
const TS_LABEL = {X:'Đủ công', N:'Nửa công', P:'Nghỉ phép', L:'Nghỉ lễ/Tết', O:'Ốm/thai sản (BHXH trả)', K:'Nghỉ không lương'};
