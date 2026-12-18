/*
 * Harness chạy code trình duyệt trong Node (vm) với DOM giả lập tối thiểu.
 * Dùng chung cho: tạo ảnh chuẩn (golden) và chạy test hồi quy.
 * Không phụ thuộc thư viện ngoài. XLSX không được nạp (các hàm Excel không chạy trong test).
 */
'use strict';
const vm = require('vm');

function fakeEl(sel){
  return {
    _sel: sel, innerHTML: '', value: '', textContent: '', className: '', dataset: {},
    classList: { add(){}, remove(){}, contains(){ return false; } },
    addEventListener(){}, querySelector(){ return fakeEl('?'); }, querySelectorAll(){ return []; },
    closest(){ return null; }
  };
}

function makeContext(){
  const els = {};
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const store = {};
  const ctx = {
    console,
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    document: {
      querySelector: s => (els[s] = els[s] || fakeEl(s)),
      querySelectorAll: () => [],
      getElementById: id => (els['#' + id] = els['#' + id] || fakeEl('#' + id)),
      createElement: t => fakeEl(t)
    },
    alert(){}, confirm(){ return true; }, prompt(){ return null; },
    setTimeout(){ return 0; }, clearTimeout(){},
    URL: { createObjectURL(){ return ''; } }, Blob: function(){}, FileReader: function(){}
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  // Math.random có seed cố định -> uid() ổn định giữa các lần chạy
  vm.runInContext('Math.random = __rnd;', Object.assign(ctx, { __rnd: rnd }));
  return { ctx, els, store };
}

/** Nạp danh sách mã nguồn [{name, code}] theo đúng thứ tự vào cùng một context. */
function loadSources(sources){
  const env = makeContext();
  for(const s of sources) vm.runInContext(s.code, env.ctx, { filename: s.name });
  env.run = code => vm.runInContext(code, env.ctx);
  return env;
}

/** Thu thập toàn bộ kết quả cần bảo vệ khỏi hồi quy. Trả về object JSON thuần. */
function collect(env){
  return JSON.parse(env.run(String.raw`(() => {
  const out = {};
  const clone = o => JSON.parse(JSON.stringify(o));
  // ---- Trạng thái khởi tạo với công ty mẫu
  load();
  const c = co();
  const byName = lines => Object.fromEntries(lines.map(L => [L.emp.name, L.k]));

  // ---- 1. Bảng lương kỳ mẫu 12/2026
  out.payroll_2026_12 = byName(payrollLines(c, '2026-12'));
  out.sum_2026_12 = sumLines(payrollLines(c, '2026-12'));

  // ---- 2. Cùng số liệu ở các kỳ có tham số luật khác nhau
  const rows12 = c.payrolls['2026-12'].rows;
  ['2025-12', '2026-03', '2026-06', '2026-07', '2027-02'].forEach(per => {
    const pr = getPayroll(c, per, true);
    Object.keys(pr.rows).forEach(id => { if(rows12[id]) pr.rows[id] = clone(rows12[id]); });
    out['payroll_' + per.replace('-', '_')] = byName(payrollLines(c, per));
  });

  // ---- 3. Biến thể tham số luật
  const s = S.settings;
  s.otFull = false; out.payroll_otFull_off = byName(payrollLines(c, '2026-12')); s.otFull = true;
  s.floorMin = false; out.payroll_floorMin_off = byName(payrollLines(c, '2026-12')); s.floorMin = true;
  c.stdMode = 'fixed'; out.payroll_stdFixed = byName(payrollLines(c, '2026-12'));
  c.stdMode = 't2t6'; out.payroll_stdT2T6 = byName(payrollLines(c, '2026-12')); c.stdMode = 't2t7';
  c.region = 'III'; out.payroll_region3 = byName(payrollLines(c, '2026-12')); c.region = 'I';
  // NV đặc thù: cam kết 08, không cư trú, không BH, không tính thuế
  const e0 = c.employees;
  const variants = {};
  [['commit08', e => { e.contract = 'ctv'; e.commit08 = true; }], ['nonres', e => { e.contract = 'khongcutru'; }],
   ['none', e => { e.taxMethod = 'none'; }], ['flatForced', e => { e.taxMethod = 'flat'; }], ['noBHYT', e => { e.bhyt = false; e.union = true; }]]
  .forEach(([k, fn]) => { const bak = clone(e0[1]); fn(e0[1]); variants[k] = calc(c, e0[1], rows12[e0[1].id], '2026-12'); Object.assign(e0[1], bak); delete e0[1].commit08; e0[1].commit08 = bak.commit08; e0[1].taxMethod = bak.taxMethod; });
  out.calc_variants = variants;

  // ---- 4. Hàm thuần
  out.progTax = [0, 1, 5e6, 10e6, 10000001, 25e6, 30e6, 45e6, 60e6, 80e6, 100e6, 150e6, 500e6].map(v => progTax(v));
  out.progTaxOld7 = [0, 4e6, 9e6, 17e6, 30e6, 50e6, 70e6, 120e6].map(v => progTaxWith(v, OLD7));
  out.stdOf = ['2026-01','2026-02','2026-12','2027-02','2028-02'].map(per => ['fixed','t2t7','t2t6'].map(m => stdOf({stdMode:m, stdDays:26}, per)));
  out.tsSum = ['XXXXX', 'XNPLOK ', 'NNNNXXKKKKKKKKKKKKKKOO', ''].map(tsSum);
  out.parse = ['1.234.567', '1,5', '12,345', '  8 ', 'abc', '-2.000', 7.5, '0,5'].map(x => [pm(x), pq(x)]);
  out.fmt = [0, 1, 999, 1000, 1234567.4, -2500, 0.5, 2.25].map(x => [money(x), m0(x), fmtIn(x)]);
  out.text = ['Công ty TNHH Á Đông', 'Đỗ Minh Phúc', '<b>"x"&</b>'].map(x => [slug(x), nz(x), esc(x)]);
  out.periods = [prevPer('2026-01'), prevPer('2026-12'), periodsInRange('2025-11', '2026-02'), perLabel('2026-07'), daysIn('2028-02')];
  out.activeIn = [{}, {active:false}, {start:'2027-01-05'}, {end:'2026-11-30'}, {start:'2026-12-31', end:'2026-12-31'}].map(e => activeIn(e, '2026-12'));
  out.P = ['2025-01', '2026-01', '2026-06', '2026-07', '2030-01'].map(P);

  // ---- 5. Nhận diện cột Excel của DN
  out.guessRole = ['STT', 'Họ và tên', 'Số CCCD', 'Mã NV', 'Lương cơ bản', 'Ngày công thực tế', 'Ngày công chuẩn', 'Lương thực tế',
    'Phụ cấp / Trách nhiệm', 'Phụ cấp / Ăn ca', 'Xăng xe', 'Tiền tăng ca', 'Tổng thu nhập', 'Lương đóng BH', 'BHXH 8%', 'BHYT 1,5%',
    'BHTN 1%', 'Cộng các khoản trích', 'Số người phụ thuộc', 'Giảm trừ gia cảnh', 'Thu nhập chịu thuế', 'Thu nhập tính thuế',
    'Thuế TNCN', 'Tạm ứng', 'Thực lĩnh', 'Ký nhận', 'Đoàn phí', 'Từ thiện', 'Thưởng KPI', 'Nghỉ phép', 'Phạt', ''].map(guessRole);
  out.isNumLike = ['12', '1.000', 'a1', '', 5, ' - '].map(isNumLike);
  out.simSig = simSig(['a','b','c'], ['a','b','d']);

  // ---- 6. Đối chiếu bảng lương DN (impCalc) với dữ liệu tổng hợp
  S.tol = 1000;
  const p12 = P('2026-12'), minW = p12.min.I;
  const mkSal = o => Object.assign({base:20000000, std:26, days:26, leave:0, bhSalary:null, deps:1, incomes:[], ot:0, advance:0, dedOther:0, charity:0, dn:{}}, o);
  const cases = {
    ok: {code:'001', name:'Người Khớp', sal: mkSal({}), bonus: []},
    oldGT: {code:'002', name:'Người GT Cũ', sal: mkSal({deps:2, dn:{giamTru:19800000, tax:999999}}), bonus: []},
    taxOT: {code:'003', name:'Người OT', sal: mkSal({ot:2000000, dn:{tnct:22000000}}), bonus: []},
    lowBH: {code:'004', name:'Người BH thấp', sal: mkSal({base:4500000, bhSalary:4500000, dn:{bhxh:360000}}), bonus: []},
    anca: {code:'005', name:'Người ăn ca', sal: mkSal({incomes:[{label:'Ăn ca', amt:1200000, bh:false, tax:'anca'}], dn:{tnct:21200000}}), bonus: []},
    bonus: {code:'006', name:'Người thưởng', sal: mkSal({base:30000000}), bonus: [{incomes:[{label:'KPI', amt:10000000, tax:'full'}], ot:0, dn:{tax:0}, sheet:'Thưởng'}]},
    bonusOnly: {code:'', name:'Chỉ có thưởng', sal: null, bonus: [{incomes:[{label:'KPI', amt:3000000, tax:'full'}], ot:0, dn:{}, sheet:'Thưởng'}]},
    matchEmp: {code:'079190002345', name:'Trần Thị Bình', sal: mkSal({base:12000000, dn:{net:1}}), bonus: []}
  };
  out.impCalc = Object.fromEntries(Object.entries(cases).map(([k, P0]) => {
    P0.key = keyOf(P0.code, P0.name);
    const r = impCalc(c, clone(P0), S.settings, p12, minW);
    return [k, {pm:r.pm, diffs:r.diffs, reasons:r.reasons, bad:r.bad, taxB:r.taxB, taxAll:r.taxAll, method:r.method, emp:!!r.emp, bonus:r.bonus.map(b=>b.pm)}];
  }));

  // ---- 7. Báo cáo tổng hợp
  out.aggregate = aggregate(c, periodsInRange('2026-01', '2026-12')).map(a => Object.assign({}, a, {emp:a.emp.name, methods:[...a.methods]}));

  // ---- 8. HTML của từng tab (giao diện không được đổi ngoài ý muốn)
  S.per = '2026-12';
  out.views = {};
  TABS.forEach(([k]) => { S.tab = k; render(); out.views[k] = document.querySelector('#view').innerHTML; });
  out.header = { ctx: [document.querySelector('#ctxName').textContent, document.querySelector('#ctxMst').textContent], tabs: document.querySelector('#tabs').innerHTML };
  out.slip = slipHTML(c, payrollLines(c, '2026-12')[0]);

  // ---- 9. Thao tác: chốt / mở chốt / chép kỳ trước / đồng bộ chấm công
  S.per = '2026-12'; S.tab = 'payroll';
  lockPayroll(); out.locked = { locked: c.payrolls['2026-12'].locked, snapLen: c.payrolls['2026-12'].snap.length };
  unlockPayroll(); out.unlocked = { locked: c.payrolls['2026-12'].locked, hasSnap: 'snap' in c.payrolls['2026-12'] };
  S.per = '2027-01'; createPayroll(true); out.copied = byName(payrollLines(c, '2027-01'));
  S.per = '2026-12'; syncTimesheet(false); out.synced = byName(payrollLines(c, '2026-12'));
  out.saved = JSON.parse(localStorage.getItem(LS)).companies.length;

  // ---- 10. Loại HĐ mới: làm nhiều nơi (DN chỉ đóng TNLĐ-BNN, 10% không ngưỡng), HĐ dịch vụ cá nhân KD (không khấu trừ)
  const e1 = c.employees[1], bak1 = clone(e1), r1 = rows12[e1.id] || {};
  out.newContracts = {};
  [['nhieunoi', '2026-12'], ['nhieunoi', '2026-03'], ['dvcn', '2026-12']].forEach(([ct, per]) => {
    e1.contract = ct; e1.taxMethod = 'auto'; e1.joinBH = false;
    const k = calc(c, e1, r1, per);
    out.newContracts[ct + '_' + per] = {method:k.method, tax:k.tax, tntt:k.tntt, bhNLD:k.bhNLD, dBHXH:k.dBHXH, bhDN:k.bhDN, net:k.net, note:k.note};
  });
  e1.contract = 'nhieunoi'; out.newContracts.smallFlat = calc(c, e1, {khoan:1000000}, '2026-12').tax;
  Object.keys(e1).forEach(k => delete e1[k]); Object.assign(e1, bak1);
  out.contractOf = ['HDLD', 'hdld2', 'HĐLĐ', 'HDTV', 'CTV', 'DVCN', 'Thử việc', 'xdth', 'abc', ''].map(contractOf);
  out.flatMin = [flatMin({contract:'ctv'}, P('2026-12')), flatMin({contract:'nhieunoi'}, P('2026-12')), flatMin(null, P('2026-03'))];
  out.guessRole2 = ['Tháng', 'Kỳ lương', 'Loại HĐ', 'Tháng 13, thưởng', 'Lương tháng', 'TNCT', 'TNTT', 'BHTNLĐ-BNN 0.5%', 'Trừ lương BH bắt buộc', 'Công đoàn', 'Kinh phí công đoàn'].map(guessRole);

  // ---- 11. Nhập bảng lương nhiều kỳ (giữ số DN)
  out.monthPer = [3, '03', 'Tháng 3', '3/2025', '03-2026', '2026-11', 13, '', null, 'Đối chiếu'].map(v => impMonthPer(v, 2026));
  const mkRow = o => Object.assign({r:1, name:'', code:'', month:null, contract:'', base:null, std:null, days:22, leave:0, bhSalary:0, deps:0,
    incomes:[], ot:0, advance:0, dedOther:0, charity:0, dn:{}}, o);
  const impRows = [
    mkRow({month:1, name:'Nguyễn Mới Một', contract:'HDLD', bhSalary:20000000, incomes:[{label:'Thưởng', amt:5000000, tax:'full'}],
      dn:{main:20000000, gross:25000000, bhxh:1600000, bhyt:300000, bhtn:200000, giamTru:15500000, tnct:25000000, tntt:7400000, tax:370000, net:22530000}}),
    mkRow({month:1, name:'Lê Thử Việc', contract:'HDTV', dn:{main:8000000, gross:8000000, tnct:8000000, tax:0, net:8000000}}),
    mkRow({month:2, name:'Lê Thử Việc', contract:'HDTV', dn:{main:4000000, gross:4000000, tnct:4000000, tax:400000, net:3600000}}),
    mkRow({month:2, name:'Lê Thử Việc', contract:'HDLD', bhSalary:10000000, dn:{main:6000000, gross:6000000, bhxh:800000, bhyt:150000, bhtn:100000, giamTru:15500000, tnct:6000000, tntt:0, tax:0, net:4950000}}),
    mkRow({month:2, name:'Lê Thử Việc', contract:'HDLD', dn:{main:1, gross:1}}),   // trùng cả loại HĐ → bỏ, báo lại
    mkRow({month:2, name:'Trần Nhiều Nơi', contract:'HDLD2', bhSalary:10000000, dn:{main:3000000, gross:3000000, tnct:3000000, tax:300000, net:2700000}}),
    mkRow({month:2, name:'Phạm Dịch Vụ', contract:'DVCN', dn:{main:30000000, gross:30000000, tax:0, net:30000000}}),
    mkRow({month:'', name:'Đối chiếu tháng 2', dn:{gross:1}}),
    mkRow({month:2, name:'Trần Thị Bình', code:'079190002345', contract:'HDLD', bhSalary:12000000, dn:{main:12000000, gross:12000000, tax:0, net:10740000}})
  ];
  const ic = sampleCompany(); ic.id = 'impco'; ic.payrolls = {}; S.companies.push(ic);
  const plan = impPlan(ic, impRows, 2026, '2026-12');
  out.impPlan = {skipped:plan.skipped, newEmps:plan.newEmps.map(e => [e.name, e.contract, e.joinBH, e.selfDeduct, e.start, e.baseSalary, e.bhSalary]),
    pers:plan.pers.map(x => ({per:x.per, n:x.lines.length, dup:x.dup, exists:x.exists, lawTax:x.lawTax, nDiff:x.nDiff, tot:{gross:x.tot.gross, tax:x.tot.tax, net:x.tot.net, bhNLD:x.tot.bhNLD, bhDN:x.tot.bhDN},
      lines:x.lines.map(L => ({name:L.emp.name, contract:L.emp.contract, k:L.k}))}))};
  impApply(ic, plan, 'thu.xlsx');
  out.impApplied = {emps:ic.employees.length, pers:Object.keys(ic.payrolls), p2:{locked:ic.payrolls['2026-02'].locked, src:ic.payrolls['2026-02'].src, n:ic.payrolls['2026-02'].snap.length},
    lines:payrollLines(ic, '2026-02').length, missingId:empsMissingId(ic).map(e => e.name).sort()};
  out.impAggregate = aggregate(ic, periodsInRange('2026-01', '2026-12')).map(a => [a.emp.name, a.months, a.gross, a.tax, [...a.methods].sort()]);
  S.cur = 'impco'; S.per = '2026-02'; S.tab = 'payroll'; render(); out.impView = document.querySelector('#view').innerHTML;

  // ---- 12. Thu nhập theo NV + đối chiếu chéo (cty mẫu: tính theo luật → khớp; cty nhập file: số DN có lệch cố ý)
  const ccShort = r => ({pers:r.pers, n:r.n, items:r.items.map(i => [i.grp, i.name, i.st, i.msg, i.det.length])});
  out.crossCheckImp = ccShort(crossCheck(ic, '2026'));
  const lv = ic.employees.find(e => e.name === 'Lê Thử Việc');
  out.incYearImp = incYear(ic, lv.id, '2026').filter(x => x.has || x.lines.length).map(x => [x.per, x.has, x.lines.map(L => [L.emp.contract, L.k.gross, L.k.tax])]);
  S.cur = 'impco'; S.per = '2026-02'; S.tab = 'income'; S.incEmp = lv.id; render(); out.incViewImp = document.querySelector('#view').innerHTML;

  // ---- 14. Tách bảng Lương / Thưởng (kỳ nhập file): cộng 2 bảng = số DN, thuế thưởng = thuế cả tháng − thuế phần lương
  const sumOf = per => { const t = sumLines(payrollLines(ic, per)); return [t.gross, t.tnct, t.tntt, t.tax, t.net, t.bhNLD]; };
  const bsBefore = sumOf('2026-01');
  boardApply(ic, ['2026-01', '2026-02'], ['Thưởng'], true);
  out.boardSplit = {before: bsBefore, after: sumOf('2026-01'), tpl: ic.boardSplit, split: ic.payrolls['2026-01'].split,
    lines: payrollLines(ic, '2026-01').map(L => [L.emp.name, L.board || 'salary', L.k.gross, L.k.tnct, L.k.bhNLD, L.k.giamTru, L.k.tntt, L.k.tax, L.k.net, (L.k.inc||[]).map(x => x[0]), L.k.whole || null])};
  out.boardCheck = ccShort(crossCheck(ic, '2026')).items.filter(i => i[2] !== 'ok');
  S.per = '2026-01'; S.tab = 'payroll'; S.board = 'bonus'; render(); out.boardView = document.querySelector('#view').innerHTML;
  const plan2 = impPlan(ic, impRows.slice(0, 1), 2026, '2026-12'); impApply(ic, plan2, 'lan2.xlsx');
  out.boardTpl = [ic.payrolls['2026-01'].split, payrollLines(ic, '2026-01').length];
  boardApply(ic, ['2026-01'], [], false); out.boardMerge = [ic.payrolls['2026-01'].split || null, payrollLines(ic, '2026-01').length, sumOf('2026-01')];
  S.board = undefined;
  S.companies = S.companies.filter(x => x.id !== 'impco'); S.cur = c.id;
  out.crossCheck = ccShort(crossCheck(c, '2026'));
  out.incSum = incSum(incYear(c, c.employees[0].id, '2026').flatMap(x => x.lines));
  out.kk05 = [1,2,3,4].map(q => kk05(c, periodsInRange('2026-' + String(q*3-2).padStart(2,'0'), '2026-' + String(q*3).padStart(2,'0'))));
  S.rep = {kind:'quarter'}; S.per = '2026-12'; S.tab = 'reports'; render(); out.kk05View = document.querySelector('#view').innerHTML.split('<h3').find(x => x.includes('05/KK')) || ''; S.rep = {};

  // ---- 13. Lịch sử HĐ & lương: mốc đầu tháng (đổi mức cả tháng), mốc giữa tháng (tách 2 dòng, BH 1 lần, thuế gộp)
  const hc = sampleCompany(); hc.id = 'histco'; S.companies.push(hc);
  const ha = hc.employees.find(e => contractTax(e) === 'prog' && e.joinBH), hb = hc.employees.find(e => e !== ha && contractTax(e) === 'prog' && activeIn(e, '2026-06'));
  const hv = (e, o) => Object.assign(histVals(e), o);
  const baseA = ha.baseSalary, baseB = hb.baseSalary;
  ha.hist = [{id:'h0', from:'2000-01-01', kind:'goc', v:histVals(ha)}, {id:'h1', from:'2026-12-16', kind:'qd', no:'QĐ01', v:hv(ha, {baseSalary:baseA + 5000000})}];
  hb.hist = [{id:'h2', from:'2000-01-01', kind:'goc', v:histVals(hb)}, {id:'h3', from:'2026-07-01', kind:'pl', no:'PL01', v:hv(hb, {baseSalary:baseB + 3000000})},
    {id:'h4', from:'2026-01-01', kind:'hd', no:'HĐ01', to:'2027-01-10', v:histVals(hb)}];
  histApplyLatest(ha); histApplyLatest(hb);
  out.histAt = [ha.baseSalary, empAt(ha, '2026-12-15').baseSalary, empAt(ha, '2026-12-16').baseSalary, empAt(hb, '2026-06-30').baseSalary, empAt(hb, '2026-07-01').baseSalary];
  out.histSegs = [empSegs(ha, '2026-12').map(g => [g.key, g.d1, g.d2, g.e.baseSalary]), empSegs(ha, '2026-11').map(g => [g.key, g.d1, g.d2]), empSegs(hb, '2026-07').length];
  out.segStd = [segStd(hc, '2026-12', 1, 15), segStd(hc, '2026-12', 16, 31), segStd({stdMode:'t2t6'}, '2026-12', 16, 31)];
  out.contractExpiry = [contractExpiry(hb, '2026-12-19', 30), contractExpiry(hb, '2026-11-01', 30), contractExpiry(ha, '2026-12-19', 30)];
  getPayroll(hc, '2026-12');
  const hl = payrollLines(hc, '2026-12').filter(L => L.emp.id === ha.id);
  out.histLines = hl.map(L => [L.key, L.seg, L.r.days, L.k.main, L.k.gross, L.k.bhNLD, L.k.giamTru, L.k.tntt, L.k.tax, L.k.net, L.k.note]);
  getPayroll(hc, '2026-06', true); getPayroll(hc, '2026-07', true);
  out.histLinesB = ['2026-06', '2026-07'].map(per => payrollLines(hc, per).filter(L => L.emp.id === hb.id).map(L => [L.k.main, L.k.tax]));
  S.cur = 'histco'; S.per = '2026-12'; S.tab = 'payroll'; render(); out.histView = document.querySelector('#view').innerHTML.split('<tr').filter(x => x.includes(ha.name)).join('<tr');
  out.histCheck = ccShort(crossCheck(hc, '2026')).items.filter(i => i[2] === 'err');
  S.companies = S.companies.filter(x => x.id !== 'histco'); S.cur = c.id;

  // ---- 15. Khôi phục khi có máy chủ: thêm/thay công ty theo mã, không xóa công ty khác; không máy chủ thì save() ghi localStorage như cũ
  const keep = S.companies.length, cRep = Object.assign(clone(c), {name: 'Thay bằng bản trong file'}), cNew = Object.assign(sampleCompany(), {id: 'moi1'});
  const okMerge = syncMergeRestore({companies: [cRep, cNew]});
  out.syncMerge = [okMerge, keep, S.companies.length, S.companies.find(x => x.id === c.id).name, S.cur, SYNC.on, saveHook === null];
  S.companies = S.companies.filter(x => x.id !== 'moi1'); S.companies[S.companies.findIndex(x => x.id === c.id)] = c; S.cur = c.id;

  // ---- 16. Hạch toán & chi trả: bút toán, chi phí theo bộ phận, danh sách chuyển khoản; bank string
  const jn = journal(c, '2026-12');
  out.journal = {rows: jn.rows.map(r => [r.d, r.cr, r.amt]), debit: jn.debit, c334: jn.c334, diff: jn.diff};
  out.costByDept = costByDept(c, '2026-12');
  c.employees[1].bank = 'Vietcombank 0071 0012 34567'; c.employees[2].bank = '19033344455 - Techcombank CN HCM';
  const tl = transferList(c, '2026-12');
  out.transfer = {bank: tl.bank.map(o => [o.emp.name, o.acc, o.bank, o.amt]), cash: tl.cash.length, tot: [tl.totBank, tl.totCash, tl.total]};
  out.bankParse = ['ACB 12345678', 'Momo/VPBank 0912345670', 'HSBC 001-234567-041', 'tiền mặt', ''].map(bankParse);
  c.acct = {regime: 'tt133', depts: {'Kinh doanh': '6421'}, adv: '334'};
  out.journal133 = journal(c, '2026-12').rows.map(r => [r.d, r.cr, r.amt]);
  S.tab = 'acct'; S.per = '2026-12'; render(); out.acctView = document.querySelector('#view').innerHTML;
  delete c.acct; c.employees[1].bank = ''; c.employees[2].bank = '';

  // ---- 17. Công ty mẫu theo loại hình DN (12 tháng): tổng năm, đối chiếu chéo, so sánh kỳ, chứng từ khấu trừ thuế
  out.samples = {};
  Object.keys(SAMPLE_KINDS).filter(k => k !== 'abc').forEach(k => {
    const sc = sampleKind(k); S.companies.push(sc);
    const ag = aggregate(sc, periodsInRange('2026-01', '2026-12'));
    const top = ag.slice().sort((a, b) => b.tax - a.tax)[0];
    const dd = perDiff(sc, '2026-12');
    out.samples[k] = {name: sc.name, emps: sc.employees.length, pers: Object.keys(sc.payrolls).length, gross: ag.reduce((s, a) => s + a.gross, 0), tax: ag.reduce((s, a) => s + a.tax, 0),
      cc: ccShort(crossCheck(sc, '2026')).n, kk4: kk05(sc, periodsInRange('2026-10', '2026-12')), j12: journal(sc, '2026-12').rows.length, j12diff: journal(sc, '2026-12').diff,
      cmp: [dd.cnt, dd.rows.filter(r => r.st !== 'same').map(r => [r.emp.name, r.st, r.why])], cert: top ? taxCertData(sc, top.emp.id, '2026') : null};
    S.companies = S.companies.filter(x => x.id !== sc.id);
  });
  S.cur = c.id; S.tab = 'clients'; S.per = '2026-12'; render(); out.clientsView = document.querySelector('#view').innerHTML;
  return JSON.stringify(out);
})()`));
}

module.exports = { loadSources, collect };
