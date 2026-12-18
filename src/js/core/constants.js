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
  khongcutru:{t:'Cá nhân không cư trú', bh:false, tax:'nonres'},
  // Làm nhiều nơi, đã đóng BH ở nơi khác: NLĐ không đóng BH, DN chỉ đóng TNLĐ-BNN (tỷ lệ c.tnld); khấu trừ 10% mọi khoản chi (không xét ngưỡng)
  nhieunoi:{t:'HĐLĐ làm nhiều nơi (đã đóng BH nơi khác)', bh:false, tax:'flat', tnldOnly:true, noMin:true},
  // Cá nhân có đăng ký kinh doanh, cam kết doanh thu dưới ngưỡng chịu thuế: DN không khấu trừ
  dvcn:{t:'HĐ dịch vụ – cá nhân kinh doanh (cam kết DT < 1 tỷ)', bh:false, tax:'none'}
};
/* Mã loại HĐ hay gặp trong file của DN → khóa CONTRACTS (so sánh sau nz()) */
const CONTRACT_CODES = {hdld:'xdth', hdld2:'nhieunoi', hdtv:'thuviec', 'thu viec':'thuviec', ctv:'ctv', 'cong tac vien':'ctv', 'thoi vu':'duoi3',
  dvcn:'dvcn', 'dich vu':'dvcn', 'khong xac dinh thoi han':'khongxdth', 'khong cu tru':'khongcutru'};
const PAYTYPES = {month:'Theo tháng (ngày công)', hour:'Theo giờ', product:'Theo sản phẩm', khoan:'Khoán / thù lao'};
const TAXM = {auto:'Tự động theo loại HĐ', prog:'Lũy tiến từng phần', flat:'Khấu trừ 10%', nonres:'Không cư trú 20%', none:'Không khấu trừ'};
const TAXKIND = {full:'Chịu thuế toàn bộ', exempt:'Miễn thuế toàn bộ', cap:'Miễn thuế có mức trần', anca:'Ăn ca (miễn theo mức luật định)'};
const TS_CODES = ['', 'X', 'N', 'P', 'L', 'O', 'K'];
const TS_LABEL = {X:'Đủ công', N:'Nửa công', P:'Nghỉ phép', L:'Nghỉ lễ/Tết', O:'Ốm/thai sản (BHXH trả)', K:'Nghỉ không lương'};
