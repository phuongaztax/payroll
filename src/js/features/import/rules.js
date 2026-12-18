/* features/import/rules.js
 * Kiểm tra mẫu DN – danh mục vai trò cột và luật đoán vai trò theo tiêu đề.
 * Phụ thuộc: core/utils(nz)
 */
/* ================= KIỂM TRA THEO MẪU DOANH NGHIỆP ================= */
const ROLES = [
  ['ignore','— Bỏ qua —',''],
  ['code','Mã NV / CCCD / MST','Nhận diện'],['name','Họ tên','Nhận diện'],
  ['month','Tháng / kỳ lương (file nhiều kỳ)','Nhận diện'],['contract','Loại HĐ (HDLD, HDLD2, CTV, HDTV, DVCN…)','Nhận diện'],
  ['base','Lương cơ bản / lương HĐ','Số liệu đầu vào'],['stdDays','Ngày công chuẩn','Số liệu đầu vào'],['days','Ngày công thực tế','Số liệu đầu vào'],['leave','Ngày phép, lễ hưởng lương','Số liệu đầu vào'],
  ['bhSalary','Lương đóng BH','Số liệu đầu vào'],['deps','Số người phụ thuộc','Số liệu đầu vào'],['income','Khoản thu nhập (phụ cấp, thưởng, KPI…)','Số liệu đầu vào'],
  ['otAmt','Tiền tăng ca, làm đêm','Số liệu đầu vào'],['advance','Tạm ứng','Số liệu đầu vào'],['dedOther','Khấu trừ khác','Số liệu đầu vào'],['charity','Từ thiện, nhân đạo (giảm trừ)','Số liệu đầu vào'],
  ['mainAmt','Lương theo ngày công','Cột DN tự tính (kiểm tra)'],['o_gross','Tổng thu nhập','Cột DN tự tính (kiểm tra)'],['o_bhxh','BHXH NLĐ','Cột DN tự tính (kiểm tra)'],['o_bhyt','BHYT NLĐ','Cột DN tự tính (kiểm tra)'],
  ['o_bhtn','BHTN NLĐ','Cột DN tự tính (kiểm tra)'],['o_bhTotal','Cộng BH NLĐ','Cột DN tự tính (kiểm tra)'],['o_union','Đoàn phí','Cột DN tự tính (kiểm tra)'],['o_giamTru','Giảm trừ gia cảnh','Cột DN tự tính (kiểm tra)'],
  ['o_tnct','Thu nhập chịu thuế','Cột DN tự tính (kiểm tra)'],['o_tntt','Thu nhập tính thuế','Cột DN tự tính (kiểm tra)'],['o_tax','Thuế TNCN','Cột DN tự tính (kiểm tra)'],['o_net','Thực lĩnh','Cột DN tự tính (kiểm tra)']
];
const ROLE_T = Object.fromEntries(ROLES.map(r=>[r[0], r[1]]));
const AMOUNT_ROLES = ['base','bhSalary','income','otAmt','advance','dedOther','charity','mainAmt','o_gross','o_bhxh','o_bhyt','o_bhtn','o_bhTotal','o_union','o_giamTru','o_tnct','o_tntt','o_tax','o_net'];
const CHECK_FIELDS = [['main','mainAmt','Lương theo công'],['gross','o_gross','Tổng thu nhập'],['bhxh','o_bhxh','BHXH'],['bhyt','o_bhyt','BHYT'],['bhtn','o_bhtn','BHTN'],['bhTotal','o_bhTotal','Cộng BH'],['union','o_union','Đoàn phí'],['giamTru','o_giamTru','Giảm trừ GC'],['tnct','o_tnct','TN chịu thuế'],['tntt','o_tntt','TN tính thuế'],['tax','o_tax','Thuế TNCN'],['net','o_net','Thực lĩnh']];
const GUESS = [
  [/^thang$|^ky$|^ky luong$|^thang luong$|^ky tinh luong$|^thang\/nam$/, 'month'],
  [/^loai (hd|hdld|hop dong)|^hd$|^loai hinh (hd|hop dong)/, 'contract'],
  [/^stt$|^tt$|^so tt|ky nhan|ghi chu|tai khoan|so tk|ngan hang|bo phan|phong ban|ngay sinh|gioi tinh|^chuc danh$/, 'ignore'],
  [/cccd|cmnd|can cuoc|ma nv|ma nhan vien|ma so thue|^mst|ma so/, 'code'],
  [/ho va ten|ho ten|ten nhan vien|^ten$/, 'name'],
  [/tam ung/, 'advance'],
  [/mien thue|khong chiu thue/, 'ignore'],
  [/luong (dong|tinh|lam can cu).*(bh|bao hiem)|muc (luong )?dong (bh|bao hiem)|^luong dong bh/, 'bhSalary'],
  [/tnld|bnn|tai nan lao dong|benh nghe nghiep/, 'ignore'],
  [/(tru|khau tru).*(bh|bao hiem)|(bh|bao hiem) bat buoc/, 'o_bhTotal'],
  [/bhxh|bao hiem xa hoi/, 'o_bhxh'], [/bhyt|bao hiem y te/, 'o_bhyt'], [/bhtn|that nghiep/, 'o_bhtn'],
  [/(cong|tong).*(bh|bao hiem|trich)|cac khoan trich/, 'o_bhTotal'],
  [/kinh phi cong doan|kpcd|^cong doan( 2%)?$/, 'ignore'],
  [/doan phi|cong doan/, 'o_union'],
  [/^so (nguoi )?phu thuoc|^so npt|^npt|nguoi phu thuoc$/, 'deps'],
  [/giam tru.*(ban than|phu thuoc)|(ban than|phu thuoc).*giam tru/, 'ignore'],
  [/giam tru|gia canh/, 'o_giamTru'],
  [/^tnct$|^tn chiu thue/, 'o_tnct'], [/^tntt$|^tn tinh thue/, 'o_tntt'],
  [/chiu thue/, 'o_tnct'], [/tinh thue/, 'o_tntt'], [/thue/, 'o_tax'],
  [/thuc linh|thuc nhan|duoc linh|so tien (duoc )?(nhan|linh)|con lai|thanh toan/, 'o_net'],
  [/tong (thu nhap|luong|cong thu nhap|tien luong|so|thuong)|cong thu nhap|^tong cong$|^tong$/, 'o_gross'],
  [/cong chuan/, 'stdDays'],
  [/luong (thuc te|theo (ngay )?cong|thoi gian|chinh|thang thuc te|ngay cong)|tien luong (theo )?(ngay )?cong/, 'mainAmt'],
  [/^gio|so gio/, 'ignore'],
  [/(ngay|so) cong|cong (thuc te|tt|lam viec|di lam)|ngay lam viec|^cong$/, 'days'],
  [/^(so ngay |ngay )?(nghi )?(phep|le)/, 'leave'],
  [/tang ca|lam them|ngoai gio|lam dem|^ot\b/, 'otAmt'],
  [/an ca|an trua|tien an|tien com/, 'income', {tax:'anca'}],
  [/luong co ban|luong (hd|hop dong)|muc luong|luong cb|luong co ban|^luong thang$/, 'base'],
  [/tu thien|nhan dao/, 'charity'],
  [/khau tru|tru khac|phat|boi thuong/, 'dedOther'],
  [/^doanh so$|doanh so (dat|thuc hien)|^ty le|%|ty le dat|^muc thuong/, 'ignore'],
  [/chuc vu|trach nhiem|tham nien|khu vuc|doc hai/, 'income', {bh:true}],
  [/phu cap|ho tro|tro cap|thuong|kpi|hoa hong|doanh so|xang|dien thoai|nha o|di lai|khac|trang phuc/, 'income']
];
function guessRole(label){
  const n = nz(label); if(!n) return null;
  for(const [re, role, extra] of GUESS) if(re.test(n)) return {role, ...(extra||{})};
  return null;
}
