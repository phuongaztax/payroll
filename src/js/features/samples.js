/* features/samples.js
 * Bộ công ty mẫu theo loại hình doanh nghiệp (sản xuất, thương mại, nhà hàng, xây dựng, công nghệ, DN siêu nhỏ),
 * mỗi công ty có bảng lương 12 tháng năm 2026 (tháng 01–11 đã chốt, tháng 12 đang lập) để dùng thử và kiểm tra.
 * Số liệu biến động theo tháng bằng công thức cố định (không ngẫu nhiên) → chạy lại luôn ra cùng kết quả.
 * Phụ thuộc: core/defaults (newEmp, defItems, uid), core/sample-data (sampleCompany), engine/payroll-store, engine/history, ui/shell
 */
const SAMPLE_KINDS = {
  abc:{t:'Công ty mẫu ABC (1 tháng, đủ các loại HĐ)', d:'7 người, chỉ có tháng 12/2026.'},
  sx:{t:'Sản xuất – may mặc', d:'Công nhân hưởng lương sản phẩm, tăng ca, ca đêm, thời vụ theo giờ, bảo vệ làm nhiều nơi.'},
  tm:{t:'Thương mại – phân phối', d:'NV kinh doanh hưởng hoa hồng + KPI, thử việc rồi ký HĐ, tăng lương giữa tháng.'},
  nh:{t:'Nhà hàng – F&B', d:'Phục vụ theo giờ, sinh viên part-time dưới ngưỡng 10%, cam kết 08, thưởng Tết. Chế độ TT 133.'},
  xd:{t:'Xây dựng', d:'Công nhân thời vụ theo công trình, tổ khoán khấu trừ 10%, thầu phụ cá nhân kinh doanh.'},
  it:{t:'Công nghệ – dịch vụ', d:'Lương cao (thuế bậc 4–5), chuyên gia nước ngoài không cư trú, lương tháng 13, tăng lương giữa tháng.'},
  sm:{t:'DN siêu nhỏ', d:'3 người, vùng IV, lương sát mức tối thiểu, chi trả tiền mặt. Chế độ TT 133.'}
};
/* Số "ngẫu nhiên" cố định theo người i, tháng m: 0..1 */
function smpF(i, m){ return ((i*37 + m*17 + i*m*7) % 11) / 10; }
function smpR(a, b, i, m, step){ step = step || 1; return Math.round((a + (b - a) * smpF(i, m)) / step) * step; }
/* Mốc lịch sử: list = [{from, kind, no, to, v:{thay đổi}}] – mốc đầu là hồ sơ gốc; field hiện tại của NV = mốc cuối */
function smpHist(e, list){
  let v = histVals(e);
  e.hist = list.map(x => { v = Object.assign({}, v, x.v || {}, {allow: Object.assign({}, v.allow, (x.v && x.v.allow) || {})}); return {id:uid(), from:x.from, kind:x.kind, no:x.no||'', signed:x.from, to:x.to||'', note:x.note||'', v:Object.assign({}, v, {allow:Object.assign({}, v.allow)})}; });
  histApplyLatest(e);
  return e;
}
function smpBase(name, mst, o){
  return Object.assign({id:uid(), name, mst, address:'', region:'I', stdDays:26, stdMode:'t2t7', kpcd:true, tnld:0.5, items:defItems(), products:[], employees:[], payrolls:{}, timesheets:{}, sample:true}, o||{});
}
/* Lập 12 tháng: vary(e, r, m, i, L) đặt số liệu từng dòng; tháng < 12 chốt */
function smpYear(c, vary){
  for(let m = 1; m <= 12; m++){
    const per = '2026-' + String(m).padStart(2, '0'), pr = getPayroll(c, per, true);
    c.employees.forEach((e, i) => {
      if(!activeIn(e, per)) return;
      // Vào làm / nghỉ việc giữa tháng: công theo số ngày làm việc trong đoạn
      const d1 = e.start && e.start.slice(0, 7) === per ? +e.start.slice(8) : 1, d2 = e.end && e.end.slice(0, 7) === per ? +e.end.slice(8) : daysIn(per);
      const segs = empSegs(e, per);
      if((d1 > 1 || d2 < daysIn(per)) && segs.length === 1 && pr.rows[e.id] && e.payType === 'month') pr.rows[e.id].days = segStd(c, per, d1, d2);
      segs.forEach((g, si) => { const r = pr.rows[g.key]; if(r) vary(g.e, r, m, i, si); });
    });
    if(m < 12){ pr.snap = payrollLines(c, per); pr.locked = true; }
  }
  return c;
}

function sampleKind(kind){
  if(kind === 'abc' || !SAMPLE_KINDS[kind]) return sampleCompany();
  return ({sx:smpSX, tm:smpTM, nh:smpNH, xd:smpXD, it:smpIT, sm:smpSM})[kind]();
}

function smpSX(){
  const c = smpBase('Công ty TNHH May mặc Phú Thịnh (mẫu Sản xuất)', '3702123456', {address:'KCN Mỹ Phước, Bình Dương', region:'II'});
  c.items.push({id:'nhatro', name:'Hỗ trợ nhà trọ', kind:'allow', fixed:true, prorate:false, bh:false, tax:'full'}, {id:'chuyencan', name:'Thưởng chuyên cần', kind:'allow', fixed:false, bh:false, tax:'full'});
  c.products = [{id:'aosm', name:'Áo sơ mi', unit:'cái', price:12000}, {id:'quan', name:'Quần âu', unit:'cái', price:15500}, {id:'donggoi', name:'Đóng gói', unit:'thùng', price:2500}];
  const E = c.employees, x = 'Xưởng may';
  E.push(newEmp({code:'074080001111', name:'Trần Quốc Thịnh', position:'Giám đốc', dept:'Ban giám đốc', contract:'khongxdth', baseSalary:35000000, deps:2, allow:{pc_cv:5000000, an_ca:1000000}, bank:'Vietcombank 0281000111222'}));
  E.push(newEmp({code:'074185002222', name:'Lê Thị Hồng Nhung', position:'Kế toán trưởng', dept:'Kế toán', contract:'khongxdth', baseSalary:15000000, deps:1, union:true, allow:{pc_tn:2000000, an_ca:1000000}, bank:'ACB 12345678'}));
  E.push(newEmp({code:'074088003333', name:'Phạm Văn Hải', position:'Quản đốc', dept:x, contract:'khongxdth', baseSalary:14000000, deps:2, union:true, allow:{pc_tn:1500000, an_ca:1000000}, bank:'Agribank 6100205123456'}));
  const cn = ['Nguyễn Thị Lan','Đặng Thị Mai','Võ Thị Thu','Huỳnh Văn Tài','Lý Thị Kim','Trịnh Thị Hoa','Bùi Văn Nam','Đỗ Thị Yến'];
  cn.forEach((n, j) => E.push(newEmp({code:'07419' + String(5000+j*111).padStart(7,'0'), name:n, position:'Công nhân may', dept:x, contract: j < 6 ? 'xdth' : 'khongxdth', payType:'product', baseSalary:0, bhSalary:5100000, deps: j % 3 === 0 ? 1 : 0, union: j % 2 === 0,
    allow:{an_ca:1000000, nhatro: j < 5 ? 500000 : 0}, bank: j === 7 ? '' : 'Vietinbank 1080' + String(20001234 + j*1111), start: j === 6 ? '2026-04-01' : '', end: j === 5 ? '2026-09-30' : ''})));
  E.push(newEmp({code:'074203007777', name:'Ngô Văn Phát', position:'Thời vụ đóng gói', dept:x, contract:'duoi3', payType:'hour', hourRate:28000, bhSalary:4730000, start:'2026-10-01', end:'2026-12-31'}));
  E.push(newEmp({code:'074204008888', name:'Cao Thị Bé', position:'Thời vụ đóng gói', dept:x, contract:'duoi3', payType:'hour', hourRate:28000, joinBH:false, start:'2026-11-15'}));
  E.push(newEmp({code:'074070009999', name:'Mai Văn Bảo', position:'Bảo vệ ca đêm', dept:'Hành chính', contract:'nhieunoi', baseSalary:6000000, multiPlace:true, allow:{an_ca:1000000}}));
  return smpYear(c, (e, r, m, i) => {
    if(e.payType === 'product'){ r.prod = {aosm:smpR(900, 1500, i, m, 10), quan:smpR(150, 400, i, m, 10), donggoi:smpR(0, 60, i, m)}; r.ot150 = smpR(0, 24, i, m); r.night = m >= 10 ? smpR(0, 30, i, m) : 0; r.vars = {chuyencan: smpF(i, m) > .3 ? 300000 : 0}; }
    if(e.payType === 'hour'){ r.hours = smpR(150, 208, i, m); r.days = Math.round(r.hours / 8); }
    if(e.payType === 'month' && i < 3){ r.ot150 = i === 2 ? smpR(4, 20, i, m) : 0; }
    if(e.payType === 'month' && i < 3 && smpF(i, m) > .8){ r.leave = 1; r.days = Math.max(0, r.days - 1); }
    if(m === 1 && e.contract !== 'nhieunoi') r.vars = Object.assign({}, r.vars, {thuong: e.payType === 'product' ? 3000000 : 8000000});   // thưởng Tết
    if(i === 4 && m === 6) r.advance = 2000000;
  });
}

function smpTM(){
  const c = smpBase('Công ty CP Thương mại Đại Phát (mẫu Thương mại)', '0109876543', {address:'Cầu Giấy, Hà Nội', stdMode:'t2t6'});
  const E = c.employees;
  E.push(newEmp({code:'001078010001', name:'Hoàng Minh Đức', position:'Tổng giám đốc', dept:'Ban giám đốc', contract:'khongxdth', baseSalary:40000000, deps:3, allow:{pc_cv:6000000, an_ca:730000, dthoai:1000000}, bank:'Techcombank 19033344455'}));
  E.push(newEmp({code:'001185010002', name:'Nguyễn Thu Trang', position:'Kế toán', dept:'Kế toán', contract:'xdth', baseSalary:13000000, deps:1, allow:{an_ca:730000}, bank:'MB 0801234567'}));
  ['Lê Quang Vinh','Trần Hải Yến','Phạm Đức Anh','Vũ Thị Ngọc','Đinh Công Sơn'].forEach((n, j) => E.push(newEmp({code:'00109' + String(1000003+j).padStart(7,'0'), name:n, position: j === 0 ? 'Trưởng nhóm kinh doanh' : 'NV kinh doanh', dept:'Kinh doanh',
    contract:'xdth', baseSalary: j === 0 ? 15000000 : 9000000, kpiBase: j === 0 ? 5000000 : 2000000, commRate: j === 0 ? 1 : 1.5, allow:{an_ca:730000, xang:1000000, dthoai:300000}, bank:'BIDV 2151000' + (4321+j*7)})));
  E.push(newEmp({code:'001200010008', name:'Bùi Tiến Dũng', position:'Thủ kho', dept:'Kho vận', contract:'xdth', baseSalary:8500000, allow:{an_ca:730000}, bank:'Vietcombank - 0011004455667'}));
  E.push(newEmp({code:'001201010009', name:'Lương Văn Toàn', position:'Lái xe giao hàng', dept:'Kho vận', contract:'xdth', baseSalary:9000000, deps:1, allow:{an_ca:730000, xang:1500000}, bank:'Vietcombank - 0011004455668'}));
  const tv = newEmp({code:'001202010010', name:'Đào Thị Phương', position:'NV kinh doanh', dept:'Kinh doanh', contract:'xdth', baseSalary:10000000, kpiBase:2000000, commRate:1.5, allow:{an_ca:730000, xang:800000}, start:'2026-03-01', bank:'TPBank 00012345678'});
  smpHist(tv, [{from:'2026-03-01', kind:'goc', no:'HĐTV-03/2026', to:'2026-04-30', v:{contract:'thuviec', baseSalary:8500000, kpiBase:0, commRate:0}}, {from:'2026-05-01', kind:'hd', no:'HĐLĐ-05/2026', to:'2027-04-30', v:{contract:'xdth', baseSalary:10000000, kpiBase:2000000, commRate:1.5}}]);
  E.push(tv);
  smpHist(E[2], [{from:'2026-01-01', kind:'goc', no:'HĐLĐ-01/2025', to:'2026-12-31', v:{baseSalary:15000000}}, {from:'2026-09-16', kind:'qd', no:'QĐ 12/2026/QĐ-ĐP', note:'Tăng lương theo kết quả 6 tháng', v:{baseSalary:18000000}}]);
  return smpYear(c, (e, r, m, i) => {
    if(e.commRate){ r.sales = smpR(150, 600, i, m, 5) * 1000000; r.kpiPct = smpR(70, 130, i, m, 5); }
    if(e.dept === 'Kho vận') r.ot150 = smpR(0, 16, i, m);
    if(m === 2) r.vars = {thuong: Math.round(pm(e.baseSalary) / 100000) * 100000};   // thưởng Tết = 1 tháng lương
    if(i === 6 && m === 8){ r.days = Math.max(0, r.days - 3); r.vars = Object.assign({}, r.vars, {kt_khac: 500000}); }
  });
}

function smpNH(){
  const c = smpBase('Công ty TNHH Nhà hàng Hương Sen (mẫu Nhà hàng)', '0315556677', {address:'Quận 1, TP. Hồ Chí Minh', stdMode:'fixed', stdDays:26, acct:{regime:'tt133'}});
  c.items.push({id:'phiphucvu', name:'Phí phục vụ chia lại', kind:'allow', fixed:false, bh:false, tax:'full'});
  const E = c.employees;
  E.push(newEmp({code:'079082020001', name:'Châu Văn Lộc', position:'Bếp trưởng', dept:'Bếp', contract:'khongxdth', baseSalary:22000000, deps:1, allow:{pc_cv:3000000, an_ca:1200000}, bank:'Sacombank 060123456789'}));
  E.push(newEmp({code:'079188020002', name:'Tô Ngọc Hân', position:'Quản lý nhà hàng', dept:'Phục vụ', contract:'xdth', baseSalary:16000000, allow:{pc_cv:2000000, an_ca:1200000}, bank:'Sacombank 060123456790'}));
  E.push(newEmp({code:'079195020003', name:'Phan Thanh Tùng', position:'Phụ bếp', dept:'Bếp', contract:'xdth', baseSalary:8000000, allow:{an_ca:1200000}, bank:'Sacombank 060123456791'}));
  ['Lâm Mỹ Duyên','Kiều Anh Tuấn','Hà Ngọc Trâm','Mạc Văn Khoa'].forEach((n, j) => E.push(newEmp({code:'07919' + String(9020004+j), name:n, position:'Phục vụ', dept:'Phục vụ', contract:'xdth', payType:'hour', hourRate:30000, bhSalary:5310000, allow:{an_ca:1200000}, bank: j < 2 ? 'Momo/VPBank 09' + (12345670+j) : ''})));
  ['Trương Gia Bảo','Ông Thị Mỹ','Quách Tuấn Kiệt'].forEach((n, j) => E.push(newEmp({code:'07920' + String(5020008+j), name:n, position:'Phục vụ part-time (sinh viên)', dept:'Phục vụ', contract:'ctv', payType:'hour', hourRate:25000, joinBH:false, commit08: j === 2})));
  return smpYear(c, (e, r, m, i) => {
    if(e.payType === 'hour'){ r.hours = e.contract === 'ctv' ? smpR(60, 230, i, m, 2) : smpR(180, 230, i, m, 2); r.days = Math.round(r.hours / 8); r.vars = {phiphucvu: smpR(300, 900, i, m) * 1000}; }
    else r.vars = {phiphucvu: smpR(500, 1500, i, m) * 1000};
    if(m === 2) r.vars.thuong = e.contract === 'ctv' ? 500000 : 3000000;
    if(e.dept === 'Bếp' && e.payType === 'month') r.ot200 = smpR(0, 16, i, m);   // làm ngày nghỉ tuần
  });
}

function smpXD(){
  const c = smpBase('Công ty TNHH Xây dựng Hòa Bình Xanh (mẫu Xây dựng)', '0401234567', {address:'Hải Châu, Đà Nẵng', region:'II', tnld:0.5});
  c.items.push({id:'luutru', name:'Phụ cấp lưu trú công trình', kind:'allow', fixed:true, prorate:true, bh:false, tax:'full'}, {id:'bhld', name:'Trang phục bảo hộ (miễn thuế)', kind:'allow', fixed:false, bh:false, tax:'cap', cap:416667});
  const E = c.employees, ct = 'Công trường';
  E.push(newEmp({code:'048075030001', name:'Nguyễn Hữu Bình', position:'Giám đốc', dept:'Ban giám đốc', contract:'khongxdth', baseSalary:30000000, deps:2, allow:{pc_cv:4000000, an_ca:1000000}, bank:'Vietinbank 101000123456'}));
  E.push(newEmp({code:'048090030002', name:'Lê Văn Chiến', position:'Chỉ huy trưởng', dept:ct, contract:'khongxdth', baseSalary:25000000, deps:1, allow:{pc_tn:3000000, an_ca:1000000, luutru:2000000}, bank:'Vietinbank 101000123457'}));
  E.push(newEmp({code:'048195030003', name:'Phan Thị Thảo', position:'Kế toán', dept:'Kế toán', contract:'xdth', baseSalary:11000000, allow:{an_ca:1000000}, bank:'Vietinbank 101000123458'}));
  E.push(newEmp({code:'048096030004', name:'Hồ Quang Minh', position:'Kỹ sư giám sát', dept:ct, contract:'xdth', baseSalary:18000000, allow:{an_ca:1000000, luutru:1500000, xang:1000000}, bank:'Vietinbank 101000123459'}));
  ['Đoàn Văn Lực','Y Krông','Thái Văn Sang','Dương Văn Tý','Trần Văn Tèo'].forEach((n, j) => E.push(newEmp({code:'04820' + String(1030005+j), name:n, position:'Công nhân xây dựng', dept:ct, contract:'duoi3', baseSalary:9500000, bhSalary:4730000, allow:{an_ca:1000000}, start:'2026-04-01', end:'2026-10-31', bank: j < 3 ? 'Agribank 400020' + (500000+j) : ''})));
  E.push(newEmp({code:'048085030010', name:'Tổ khoán Lê Văn Đức', position:'Tổ trưởng tổ khoán nhân công', dept:ct, contract:'ctv', payType:'khoan', joinBH:false}));
  E.push(newEmp({code:'048079030011', name:'Hộ KD Phạm Văn Út (thầu phụ điện nước)', position:'Thầu phụ cá nhân', dept:ct, contract:'dvcn', payType:'khoan', joinBH:false, bank:'Agribank 4000209999'}));
  return smpYear(c, (e, r, m, i) => {
    if(e.contract === 'duoi3'){ r.days = smpR(20, 27, i, m); r.ot150 = smpR(0, 30, i, m); r.vars = {bhld: m === 4 ? 500000 : 0}; }
    if(e.payType === 'khoan') r.khoan = m >= 3 && m <= 11 ? smpR(8, 45, i, m) * 1000000 : (e.contract === 'ctv' ? 3000000 : 0);
    if(i === 1 && m >= 4 && m <= 10) r.night = smpR(0, 20, i, m);
    if(m === 12 && e.payType === 'month' && e.contract !== 'duoi3') r.vars = Object.assign({}, r.vars, {thuong: Math.round(pm(e.baseSalary) * 0.5)});
    if(i === 5 && m === 5) r.advance = 3000000;
  });
}

function smpIT(){
  const c = smpBase('Công ty TNHH Phần mềm Sao Việt (mẫu Công nghệ)', '0318889900', {address:'Thủ Đức, TP. Hồ Chí Minh', stdMode:'t2t6', tnld:0.5});
  c.items.push({id:'thang13', name:'Lương tháng 13', kind:'allow', fixed:false, bh:false, tax:'full'}, {id:'bhsk', name:'Bảo hiểm sức khỏe (không bắt buộc)', kind:'allow', fixed:false, bh:false, tax:'full'});
  const E = c.employees, d = 'Phát triển phần mềm';
  E.push(newEmp({code:'079080040001', name:'Võ Thành Nhân', position:'Giám đốc', dept:'Ban giám đốc', contract:'khongxdth', baseSalary:90000000, deps:2, allow:{pc_cv:10000000, an_ca:1200000}, bank:'HSBC 001-234567-041'}));
  E.push(newEmp({code:'079088040002', name:'Đặng Thùy Linh', position:'Trưởng nhóm', dept:d, contract:'khongxdth', baseSalary:55000000, deps:1, union:true, allow:{pc_tn:5000000, an_ca:1200000}, bank:'Techcombank 19034567890'}));
  E.push(newEmp({code:'079092040003', name:'Lý Hoàng Phúc', position:'Kỹ sư phần mềm', dept:d, contract:'khongxdth', baseSalary:42000000, allow:{an_ca:1200000}, bank:'Techcombank 19034567891'}));
  E.push(newEmp({code:'079096040004', name:'Nguyễn Khánh Vy', position:'Kỹ sư phần mềm', dept:d, contract:'xdth', baseSalary:30000000, deps:1, allow:{an_ca:1200000}, bank:'Techcombank 19034567892'}));
  E.push(newEmp({code:'079199040005', name:'Trần Gia Huy', position:'Kỹ sư kiểm thử', dept:d, contract:'xdth', baseSalary:20000000, allow:{an_ca:1200000}, bank:'Techcombank 19034567893', start:'2026-06-15'}));
  E.push(newEmp({code:'079190040006', name:'Phạm Ngọc Diệp', position:'Nhân sự – hành chính', dept:'Hành chính', contract:'xdth', baseSalary:16000000, allow:{an_ca:1200000}, bank:'Techcombank 19034567894', end:'2026-08-31'}));
  E.push(newEmp({code:'C12345678', mst:'8765432109', name:'John Michael Smith', position:'Chuyên gia tư vấn (nước ngoài, < 183 ngày)', dept:d, contract:'khongcutru', payType:'khoan', joinBH:false, start:'2026-03-01', end:'2026-06-30', bank:'Citibank 0123456789'}));
  E.push(newEmp({code:'079201040008', name:'Hà Minh Quân', position:'Lập trình viên tự do', dept:d, contract:'ctv', payType:'khoan', joinBH:false, bank:'Momo 0901234567'}));
  E.push(newEmp({code:'079203040009', name:'Lưu Bảo Ngọc', position:'Thực tập sinh', dept:d, contract:'thuviec', baseSalary:5000000, joinBH:false, start:'2026-07-01', end:'2026-09-30', commit08:true}));
  smpHist(E[3], [{from:'2026-01-01', kind:'goc', no:'HĐLĐ-07/2025', to:'2027-06-30', v:{baseSalary:30000000}}, {from:'2026-07-16', kind:'qd', no:'QĐ 05/2026', note:'Thăng cấp Senior', v:{baseSalary:38000000}}]);
  return smpYear(c, (e, r, m, i) => {
    if(e.contract === 'khongcutru') r.khoan = 120000000;
    if(e.contract === 'ctv') r.khoan = m % 3 === 0 ? smpR(15, 40, i, m) * 1000000 : (m % 2 ? 4000000 : 0);
    if(m === 12 && ['khongxdth','xdth'].includes(e.contract)) r.vars = {thang13: pm(e.baseSalary)};
    if(['khongxdth','xdth'].includes(e.contract)) r.vars = Object.assign({}, r.vars, {bhsk: m === 1 ? 6000000 : 0});
    if(m % 3 === 0 && e.contract === 'khongxdth') r.ot150 = smpR(0, 20, i, m);
    if(i === 0) r.charity = m === 9 ? 5000000 : 0;
  });
}

function smpSM(){
  const c = smpBase('Công ty TNHH Dịch vụ Tiện Lợi (mẫu DN siêu nhỏ)', '6001234567', {address:'Buôn Ma Thuột, Đắk Lắk', region:'IV', stdDays:26, stdMode:'fixed', kpcd:false, acct:{regime:'tt133'}});
  const E = c.employees;
  E.push(newEmp({code:'066085050001', name:'Y Bhiơ Niê', position:'Giám đốc', dept:'Quản lý', contract:'khongxdth', baseSalary:8000000, deps:2, allow:{an_ca:730000}}));
  E.push(newEmp({code:'066190050002', name:'Nguyễn Thị Hằng', position:'Kế toán kiêm thủ quỹ', dept:'Quản lý', contract:'xdth', baseSalary:5500000, allow:{an_ca:730000}}));
  E.push(newEmp({code:'066198050003', name:'H Lan Êban', position:'NV bán hàng', dept:'Bán hàng', contract:'xdth', baseSalary:3700000, allow:{an_ca:730000}, commRate:3}));
  return smpYear(c, (e, r, m, i) => {
    if(e.commRate) r.sales = smpR(20, 60, i, m) * 1000000;
    if(i === 2 && m === 7){ r.leave = 2; r.days = Math.max(0, r.days - 4); }
    if(m === 1) r.vars = {thuong: 1000000};
  });
}

/* Màn chọn loại công ty mẫu */
function pickSample(){
  openModal(`<h2>Thêm công ty mẫu để dùng thử</h2><p class="note">Mỗi công ty mẫu (trừ ABC) có đủ bảng lương 12 tháng năm 2026: tháng 01–11 đã chốt, tháng 12 đang lập. Dùng để làm quen và thử các báo cáo quý, quyết toán, hạch toán. Xóa được bất cứ lúc nào ở Danh sách khách hàng.</p>
    <div class="smpgrid">${Object.entries(SAMPLE_KINDS).map(([k, x]) => `<button class="smp" onclick="addSampleKind('${k}')"><b>${esc(x.t)}</b><span>${esc(x.d)}</span></button>`).join('')}</div>
    <div class="bar" style="justify-content:flex-end"><button class="btn" onclick="closeModal()">Đóng</button></div>`);
}
function addSampleKind(kind){ const c = sampleKind(kind); S.companies.push(c); S.cur = c.id; S.per = '2026-12'; S.tab = 'payroll'; closeModal(); render(); toast('Đã thêm ' + c.name); }
