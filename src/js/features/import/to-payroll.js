/* features/import/to-payroll.js
 * Nhập bảng lương của DN vào kỳ lương (một hoặc nhiều tháng) – GIỮ SỐ DN.
 * Mỗi tháng thành một kỳ đã chốt (snap) có src:'import'; mỗi dòng có k.law (số tính theo luật) và k.diffs/k.reasons để báo lệch.
 * Báo cáo thuế, quyết toán đọc kỳ này như kỳ chốt bình thường (payrollLines → snap).
 * Phụ thuộc: reader (readRows, findEmp, keyOf), check (impCalc), engine/law, engine/payroll-store (snapEmp), core/defaults (newEmp)
 */

/* Giá trị ô "Tháng" → 'YYYY-MM'. Nhận: 3 | '03' | 'Tháng 3' | '3/2026' | '03-2026' | '2026-03'. Không hợp lệ → null */
function impMonthPer(v, year){
  if(v===null || v===undefined || v==='') return null;
  const s = String(v).trim();
  let m, y = +year;
  let x = s.match(/^(\d{4})[-/.](\d{1,2})$/);
  if(x){ y = +x[1]; m = +x[2]; }
  else if((x = s.match(/(\d{1,2})\s*[-/.]\s*(\d{4})$/))){ m = +x[1]; y = +x[2]; }
  else if((x = s.match(/^(?:thang|tháng|t)?\s*(\d{1,2})$/i))) m = +x[1];
  else return null;
  if(!(m>=1 && m<=12) || !(y>=2000 && y<=2100)) return null;
  return `${y}-${String(m).padStart(2,'0')}`;
}

/* Dòng DN → kỳ: có cột tháng thì theo cột (dòng không có tháng – dòng đối chiếu, chênh lệch – bị bỏ); không có thì vào kỳ fallback */
function impGroupRows(rows, year, fallbackPer){
  const out = {}, skipped = [];
  rows.forEach(o => {
    const hasMonthCol = o.month !== null && o.month !== undefined;
    const per = hasMonthCol ? impMonthPer(o.month, year) : fallbackPer;
    if(!per){ skipped.push(o); return; }
    (out[per] = out[per] || []).push(o);
  });
  return {byPer: out, skipped};
}

/* NV dùng để tính cho 1 dòng: hồ sơ có sẵn (hoặc NV mới tạm), loại HĐ lấy theo file nếu có */
function impRowEmp(base, o){
  const ct = contractOf(o.contract);
  const e = Object.assign({}, base);
  if(ct){
    e.contract = ct; e.taxMethod = 'auto';
    const hasBH = (o.bhSalary||0) > 0 || (o.dn.bhxh||0) > 0 || (o.dn.bhTotal||0) > 0;
    e.joinBH = CONTRACTS[ct].bh && hasBH;
    // HĐ lũy tiến: NV mới thì có giảm trừ bản thân, NV có sẵn giữ theo hồ sơ; HĐ khác: không giảm trừ
    e.selfDeduct = CONTRACTS[ct].tax === 'prog' ? (base._new ? true : base.selfDeduct) : false;
  }
  if(o.deps!=null) e.deps = o.deps;
  if((o.bhSalary||0) > 0) e.bhSalary = o.bhSalary;
  return e;
}

/* Một dòng kỳ lương từ số DN (giữ số DN, thiếu cột nào thì lấy số tính theo luật) */
function impBuildLine(c, per, o, e){
  const s = S.settings, p = P(per), minW = p.min[c.region||'I'];
  // Giữ số DN: lương theo công lấy đúng số DN (nếu có cột) – so với luật chỉ soát BH, giảm trừ, miễn thuế, thuế
  const sal = Object.assign({}, o, {std: o.std || stdOf(c, per)}, o.dn.main!=null ? {base:null} : {});
  const res = impCalc(c, {key:keyOf(o.code, o.name), code:o.code, name:o.name, sal, bonus:[], emp:e}, s, p, minW);
  const law = res.pm, dn = o.dn;
  const pick = f => dn[f]!=null ? R(dn[f]) : (law[f]||0);
  const hasParts = ['bhxh','bhyt','bhtn'].some(f => dn[f]!=null);
  const nBHXH = hasParts ? pick('bhxh') : law.bhxh, nBHYT = hasParts ? pick('bhyt') : law.bhyt, nBHTN = hasParts ? pick('bhtn') : law.bhtn;
  const bhNLD = dn.bhTotal!=null ? R(dn.bhTotal) : nBHXH+nBHYT+nBHTN;
  // Phần DN đóng: không có trên bảng lương NLĐ → tính theo luật trên lương đóng BH
  const ct = CONTRACTS[e.contract] || {};
  const bhBase = (o.bhSalary||0) > 0 ? o.bhSalary : (nBHXH > 0 ? nBHXH/(s.nld.bhxh/100) : 0);
  const baseXH = Math.min(bhBase, 20*p.ref), baseTN = Math.min(bhBase, 20*minW);
  let dBHXH = 0, dBHYT = 0, dBHTN = 0, kpcd = 0;
  if(ct.tnldOnly) dBHXH = R(baseXH*(+c.tnld||0)/100);
  else if(e.joinBH && bhNLD > 0){
    dBHXH = R(baseXH*(s.dn.bhxh + s.dn.om + (+c.tnld||0))/100);
    dBHYT = e.bhyt!==false ? R(baseXH*s.dn.bhyt/100) : 0;
    dBHTN = R(baseTN*s.dn.bhtn/100);
    if(c.kpcd) kpcd = R(baseXH*s.dn.kpcd/100);
  }
  const gross = pick('gross'), tnct = pick('tnct');
  const allow = R(o.incomes.reduce((a,x)=>a+x.amt,0));
  const k = {days:o.days||0, leave:o.leave||0, paid:(o.days||0)+(o.leave||0), main:pick('main'), prodAmt:0, ot:R(o.ot), night:0, otTotal:R(o.ot),
    items:{}, allow, kpi:0, comm:0, gross, exempt:Math.max(0, gross - tnct), otEx:0, tnct,
    bhBase:R(bhBase), baseXH:R(baseXH), baseTN:R(baseTN), nBHXH, nBHYT, nBHTN, bhNLD, dBHXH, dBHYT, dBHTN, bhDN:dBHXH+dBHYT+dBHTN, kpcd,
    union:pick('union'), method:res.method, giamTru:pick('giamTru'), charity:R(o.charity||0), tntt:pick('tntt'), tax:pick('tax'), note:'',
    advance:R(o.advance||0), ded:R(o.dedOther||0), net:pick('net'), deps:pq(e.deps),
    src:'dn', inc:o.incomes.filter(x=>x.amt).map(x=>[x.label, R(x.amt)]), row:o.r,
    law:{gross:law.gross, tnct:law.tnct, bhNLD:law.bhTotal, giamTru:law.giamTru, tax:law.tax, net:law.net}, diffs:res.diffs, reasons:res.reasons};
  const emp = snapEmp(e);
  return {emp, r:{days:o.days, leave:o.leave}, k};
}

/* Lập kế hoạch nhập: rows = readRows của các sheet bảng lương (kèm o.std của mẫu). Không sửa dữ liệu. */
function impPlan(c, rows, year, fallbackPer){
  const {byPer, skipped} = impGroupRows(rows, year, fallbackPer);
  const created = {};   // NV mới tạm theo khóa người
  const pers = Object.keys(byPer).sort().map(per => {
    const seen = {}; const lines = []; const dup = [];
    byPer[per].forEach(o => {
      const key = keyOf(o.code, o.name);
      // Một người 2 dòng trong tháng: khác loại HĐ (đổi HĐ giữa tháng: thử việc → chính thức) thì giữ cả 2; trùng cả loại HĐ thì lấy dòng đầu, báo lại
      const lk = key + '|' + (contractOf(o.contract) || '');
      if(seen[lk]){ dup.push(o.name); return; }
      seen[lk] = true;
      let base = findEmp(c, o.code, o.name) || created[key];
      if(!base){
        const ct = contractOf(o.contract) || 'xdth';
        base = created[key] = newEmp({name:o.name, code:o.code, contract:ct, payType:'month', baseSalary:R(o.base||0), bhSalary:R(o.bhSalary||0),
          joinBH:false, deps:o.deps||0, selfDeduct:CONTRACTS[ct].tax==='prog', start:per+'-01', _new:true});
      }
      const L = impBuildLine(c, per, o, impRowEmp(base, o));
      if(created[key]){ created[key].contract = L.emp.contract; if(o.base) created[key].baseSalary = R(o.base); if(o.bhSalary) created[key].bhSalary = R(o.bhSalary); const re = impRowEmp(base, o); created[key].joinBH = !!re.joinBH; created[key].selfDeduct = re.selfDeduct !== false; }
      lines.push(L);
    });
    const tot = sumLines(lines);
    const lawTax = lines.reduce((a,L)=>a+L.k.law.tax,0), lawNet = lines.reduce((a,L)=>a+L.k.law.net,0);
    return {per, lines, dup, exists: !!c.payrolls[per], tot, lawTax, lawNet, nDiff: lines.filter(L=>Object.keys(L.k.diffs).length).length};
  });
  const newEmps = Object.values(created);
  return {year, pers, newEmps, skipped: skipped.length};
}

/* Ghi kế hoạch vào công ty: thêm NV mới, mỗi tháng thành kỳ đã chốt giữ số DN */
function impApply(c, plan, src){
  plan.newEmps.forEach(e => { delete e._new; if(!c.employees.some(x=>x.id===e.id)) c.employees.push(e); });
  plan.pers.forEach(x => {
    c.payrolls[x.per] = {rows:{}, locked:true, snap:x.lines, src:'import', file:src||'', n:x.lines.length};
    if((c.boardSplit||[]).length) c.payrolls[x.per].split = c.boardSplit.slice();   // mẫu tách bảng Lương/Thưởng đã lưu của công ty
  });
}

/* NV thiếu MST/CCCD (cần cho tờ khai, quyết toán) */
function empsMissingId(c, ids){
  return c.employees.filter(e => (!ids || ids.includes(e.id)) && !String(e.mst||'').trim() && String(e.code||'').replace(/\D/g,'').length < 9);
}

/* ---------- Giao diện ---------- */
function impSalaryRows(c){
  const rows = []; let file = '';
  IMP.files.forEach((f, fi) => f.sheets.forEach((sh, si) => {
    const t = c.templates.find(x=>x.id===sh.tpl); if(!t || t.kind==='bonus') return;
    file = file || f.name;
    readRows(fi, si, t).forEach(o => { if(!o.std && pq(t.std)) o.std = pq(t.std); rows.push(o); });
  }));
  return {rows, file, hasMonth: rows.some(o => o.month!==null && o.month!==undefined)};
}
function impPreview(year){
  const c = co();
  const {rows, file, hasMonth} = impSalaryRows(c);
  if(!rows.length){ alert('Chưa có sheet bảng lương nào được gán mẫu (bảng thưởng sẽ làm ở bước tách bảng).'); return; }
  year = year || +S.per.slice(0,4);
  const plan = impPlan(c, rows, year, S.per);
  IMP.plan = {plan, file};
  const old = plan.pers.filter(x=>x.exists);
  openModal(`<h2>Nhập vào bảng lương – giữ số của doanh nghiệp</h2>
    <p class="note">File: <b>${esc(file)}</b> • ${hasMonth?`Có cột tháng → tách thành <b>${plan.pers.length}</b> kỳ`:`Không có cột tháng → nhập vào kỳ <b>${perLabel(S.per)}</b>`}${plan.skipped?` • bỏ qua ${plan.skipped} dòng không có tháng (dòng đối chiếu, chênh lệch…)`:''}.
    Mỗi tháng thành một <b>kỳ đã chốt</b> với đúng số DN; cột "Lệch thuế so với luật" để rà soát.</p>
    ${hasMonth?`<div class="bar"><label class="ck">Năm của các tháng trong file <input id="impYear" type="number" value="${year}" style="width:90px" onchange="impPreview(+this.value)"></label></div>`:''}
    <div class="tw" style="max-height:46vh"><table><thead><tr><th>Kỳ</th><th>Số người</th><th>Tổng thu nhập</th><th>BH NLĐ</th><th>Thuế TNCN (DN)</th><th>Thuế theo luật</th><th>Thực lĩnh (DN)</th><th>Số người lệch</th><th>Kỳ đang có</th></tr></thead><tbody>
    ${plan.pers.map(x=>`<tr><td><b>${perLabel(x.per)}</b>${x.dup.length?`<br><small style="color:#b45309">trùng dòng: ${esc(x.dup.join(', '))}</small>`:''}</td><td class="c">${x.lines.length}</td>
      <td class="n">${m0(x.tot.gross)}</td><td class="n">${m0(x.tot.bhNLD)}</td><td class="n">${m0(x.tot.tax)}</td>
      <td class="n" style="${Math.abs(x.lawTax-x.tot.tax)>1000?'color:#b91c1c;font-weight:600':''}">${m0(x.lawTax)}</td><td class="n">${m0(x.tot.net)}</td>
      <td class="c">${x.nDiff?`<span class="tag w">${x.nDiff}</span>`:'<span class="tag ok">0</span>'}</td>
      <td>${x.exists?'<span class="tag w">Đã có – sẽ ghi đè</span>':'Trống'}</td></tr>`).join('')}</tbody></table></div>
    ${plan.newEmps.length?`<p class="note" style="color:#b45309">Sẽ thêm <b>${plan.newEmps.length}</b> nhân viên chưa có trong danh sách (theo họ tên, loại HĐ lấy từ file): ${plan.newEmps.slice(0,12).map(e=>esc(e.name)).join(', ')}${plan.newEmps.length>12?'…':''}</p>`:''}
    ${old.length?`<p class="note" style="color:#b91c1c">${old.length} kỳ đã có dữ liệu (${old.map(x=>perLabel(x.per)).join(', ')}) sẽ bị thay bằng số trong file.</p>`:''}
    <div class="bar" style="margin-top:12px"><button class="btn pri" onclick="impCommit()">Nhập ${plan.pers.length} kỳ</button><button class="btn" onclick="closeModal()">Hủy</button></div>`);
}
function impCommit(){
  const c = co(), x = IMP.plan; if(!x) return;
  const old = x.plan.pers.filter(p=>p.exists);
  if(old.length && !confirm(`Ghi đè ${old.length} kỳ đã có (${old.map(p=>perLabel(p.per)).join(', ')})?`)) return;
  impApply(c, x.plan, x.file);
  const ids = [...new Set(x.plan.pers.flatMap(p=>p.lines.map(L=>L.emp.id)))];
  const miss = empsMissingId(c, ids);
  IMP.plan = null; closeModal();
  S.per = x.plan.pers[x.plan.pers.length-1].per; S.tab = 'payroll'; render();
  toast(`Đã nhập ${x.plan.pers.length} kỳ lương`);
  if(miss.length) alert(`Có ${miss.length} nhân viên chưa khai báo MST / số CCCD:\n${miss.slice(0,15).map(e=>'• '+e.name).join('\n')}${miss.length>15?'\n…':''}\n\nVào tab Nhân viên để khai báo – cần cho báo cáo thuế và quyết toán năm.`);
}
