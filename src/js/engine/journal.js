/* engine/journal.js
 * Hạch toán & chi trả lương (không chạm DOM):
 *   - journal(c, per): bút toán tiền lương, BH, KPCĐ, thuế TNCN, tạm ứng, chi trả theo chế độ kế toán của công ty (c.acct).
 *   - costByDept(c, per): chi phí nhân công theo bộ phận (lương + BH/KPCĐ DN đóng).
 *   - transferList(c, per): danh sách chi lương chuyển khoản / tiền mặt (gộp các dòng của cùng 1 người).
 * c.acct (tùy chọn, field mới) = {regime:'tt99'|'tt133', depts:{tên bộ phận: TK chi phí}, adv, union, ded}
 * Phụ thuộc: payroll-store (payrollLines), utils (nz, R)
 */
const ACCT = {
  tt99:{t:'Thông tư 99/2025 (DN thông thường, thay Thông tư 200)', cost:'642', prod:'622', sale:'641', pay:'334', bhxh:'3383', bhyt:'3384', bhtn:'3386', kpcd:'3382', union:'3388', tax:'3335', adv:'141', ded:'1388', bank:'112', cash:'111'},
  tt133:{t:'Thông tư 133/2016 (DN nhỏ và vừa)', cost:'6422', prod:'154', sale:'6421', pay:'334', bhxh:'3383', bhyt:'3384', bhtn:'3385', kpcd:'3382', union:'3388', tax:'3335', adv:'141', ded:'1388', bank:'112', cash:'111'}
};
function acctOf(c){
  const a = c.acct || {}, b = ACCT[a.regime] || ACCT.tt99, o = Object.assign({}, b);
  ['adv','union','ded'].forEach(f => { if(a[f]) o[f] = String(a[f]).trim(); });
  return o;
}
/* TK chi phí của bộ phận: theo thiết lập, chưa thiết lập thì đoán theo tên (sản xuất → 622/154, bán hàng → 641/6421, còn lại → 642/6422) */
function acctGuess(c, dept){
  const A = acctOf(c), n = nz(dept);
  if(/san xuat|xuong|cong nhan|phan xuong|thi cong|cong truong|bep|che bien/.test(n)) return A.prod;
  if(/kinh doanh|ban hang|sale|marketing|thi truong|cua hang|phuc vu/.test(n)) return A.sale;
  return A.cost;
}
function costAcct(c, dept){ const d = (c.acct && c.acct.depts) || {}; return String(d[dept||''] || '').trim() || acctGuess(c, dept); }

function costByDept(c, per){
  const m = {};
  payrollLines(c, per).forEach(L => {
    const dept = L.emp.dept || '', a = m[dept] = m[dept] || {dept, acct:costAcct(c, dept), ids:new Set(), gross:0, bhDN:0, kpcd:0};
    a.ids.add(L.emp.id); a.gross += L.k.gross||0; a.bhDN += L.k.bhDN||0; a.kpcd += L.k.kpcd||0;
  });
  return Object.values(m).map(a => ({dept:a.dept, acct:a.acct, n:a.ids.size, gross:a.gross, bhDN:a.bhDN, kpcd:a.kpcd, total:a.gross+a.bhDN+a.kpcd}))
    .sort((x, y) => x.acct < y.acct ? -1 : x.acct > y.acct ? 1 : (x.dept < y.dept ? -1 : 1));
}

/* Số TK & tên ngân hàng tách từ ô "Ngân hàng / số tài khoản" (vd "Vietcombank 0071 0012 34567", "0071001234567 - VCB") */
function bankParse(s){
  s = String(s||'').trim(); if(!s) return {acc:'', bank:''};
  const m = s.match(/\d[\d .\-]{4,}\d/);
  if(!m) return {acc:'', bank:s};
  const acc = m[0].replace(/\D/g, '');
  const bank = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/^[\s\-–:,;/|]+|[\s\-–:,;/|]+$/g, '').replace(/\s+/g, ' ').trim();
  return {acc, bank};
}

/* Gộp thực lĩnh theo người (1 người có thể nhiều dòng: tách đoạn giữa tháng, bảng thưởng) */
function transferList(c, per){
  const m = {}, order = [];
  payrollLines(c, per).forEach(L => {
    const id = L.emp.id;
    if(!m[id]){ m[id] = {emp:L.emp, net:0}; order.push(id); }
    m[id].emp = L.emp; m[id].net += L.k.net||0;
  });
  const bank = [], cash = [], zero = [];
  order.forEach(id => {
    const x = m[id], b = bankParse(x.emp.bank), o = {emp:x.emp, acc:b.acc, bank:b.bank, amt:R(x.net)};
    if(o.amt < 0) zero.push(o); else if(o.amt === 0) return; else if(b.acc) bank.push(o); else cash.push(o);
  });
  const sum = a => a.reduce((s, o) => s + o.amt, 0);
  return {bank, cash, zero, totBank:sum(bank), totCash:sum(cash), total:sum(bank)+sum(cash)+sum(zero)};
}

/* Bút toán tháng per. Trả {rows:[{t, d, cr, amt}], debit, credit, c334:{cr, dr}, diff}
 * Có 334 = tổng thu nhập; Nợ 334 = BH NLĐ + đoàn phí + thuế + tạm ứng + khấu trừ khác + thực lĩnh.
 * Số DN (kỳ nhập file) có thể không khớp đúng công thức → dòng "chênh lệch" để bút toán vẫn cân, kèm cảnh báo diff */
function journal(c, per){
  const A = acctOf(c), lines = payrollLines(c, per), rows = [];
  const add = (t, d, cr, amt) => { amt = R(amt); if(amt && d !== cr) rows.push({t, d, cr, amt}); };
  const byAcct = {};
  lines.forEach(L => { const a = costAcct(c, L.emp.dept), o = byAcct[a] = byAcct[a] || {gross:0, x:0, y:0, n:0, k:0}; const k = L.k;
    o.gross += k.gross||0; o.x += k.dBHXH||0; o.y += k.dBHYT||0; o.n += k.dBHTN||0; o.k += k.kpcd||0; });
  const accts = Object.keys(byAcct).sort();
  accts.forEach(a => add('Tiền lương, phụ cấp phải trả người lao động', a, A.pay, byAcct[a].gross));
  accts.forEach(a => { const o = byAcct[a];
    add('BHXH (gồm TNLĐ-BNN) doanh nghiệp đóng', a, A.bhxh, o.x); add('BHYT doanh nghiệp đóng', a, A.bhyt, o.y);
    add('BHTN doanh nghiệp đóng', a, A.bhtn, o.n); add('Kinh phí công đoàn', a, A.kpcd, o.k); });
  const t = {nx:0, ny:0, nn:0, union:0, tax:0, adv:0, ded:0, gross:0}; const tl = transferList(c, per);
  lines.forEach(L => { const k = L.k; t.nx += k.nBHXH||0; t.ny += k.nBHYT||0; t.nn += k.nBHTN||0; t.union += k.union||0; t.tax += k.tax||0; t.adv += k.advance||0; t.ded += k.ded||0; t.gross += k.gross||0; });
  // Số DN chỉ có tổng BH NLĐ (không tách) → dồn phần chưa tách vào BHXH
  const bhN = lines.reduce((s, L) => s + (L.k.bhNLD||0), 0), rest = bhN - (t.nx + t.ny + t.nn);
  add('BHXH trừ vào lương người lao động', A.pay, A.bhxh, t.nx + rest); add('BHYT trừ vào lương người lao động', A.pay, A.bhyt, t.ny);
  add('BHTN trừ vào lương người lao động', A.pay, A.bhtn, t.nn); add('Đoàn phí công đoàn trừ lương', A.pay, A.union, t.union);
  add('Thuế TNCN khấu trừ', A.pay, A.tax, t.tax); add('Trừ tạm ứng lương', A.pay, A.adv, t.adv); add('Khấu trừ khác', A.pay, A.ded, t.ded);
  add('Chi trả lương qua ngân hàng', A.pay, A.bank, tl.totBank); add('Chi trả lương bằng tiền mặt', A.pay, A.cash, tl.totCash);
  const zero = tl.zero.reduce((s, o) => s + o.amt, 0);   // thực lĩnh âm (tạm ứng/khấu trừ vượt thu nhập): treo công nợ, không chi
  // Lệch ≤ 1 đ mỗi dòng = làm tròn của số DN (lẻ đồng) → bỏ qua
  const dr334 = bhN + t.union + t.tax + t.adv + t.ded + tl.totBank + tl.totCash, d0 = R(t.gross - dr334 - zero), diff = Math.abs(d0) <= lines.length ? 0 : d0;
  if(diff > 0) add('Chênh lệch số liệu (còn phải trả, cần kiểm tra)', A.pay, '3388', diff);
  else if(diff < 0) add('Chênh lệch số liệu (chi vượt, cần kiểm tra)', '1388', A.pay, -diff);
  const debit = rows.reduce((s, r) => s + r.amt, 0);
  return {rows, debit, credit:debit, c334:{cr:R(t.gross), dr:R(dr334 + Math.max(0, diff))}, diff, zero, A};
}
