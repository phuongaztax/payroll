/* features/import/check.js
 * Kiểm tra mẫu DN – tính lại & đối chiếu, suy luận nguyên nhân sai lệch.
 * Phụ thuộc: reader, engine/law
 */

function impRun(){
  const c = co(), s = S.settings, p = P(S.per), minW = p.min[c.region||'I'];
  S.tol = pm($('#tol') ? $('#tol').value : 1000);
  const people = {}; const sheetsUsed = [];
  IMP.files.forEach((f, fi) => f.sheets.forEach((sh, si) => {
    const t = c.templates.find(x=>x.id===sh.tpl); if(!t) return;
    sheetsUsed.push({fi, si, t});
    readRows(fi, si, t).forEach(o => {
      const k = keyOf(o.code, o.name);
      const P0 = people[k] = people[k] || {key:k, code:o.code, name:o.name, sal:null, bonus:[]};
      if(!P0.code && o.code) P0.code = o.code;
      if(t.kind==='bonus') P0.bonus.push({...o, fi, si, sheet:sh.name}); else if(!P0.sal) P0.sal = {...o, fi, si, sheet:sh.name, std: o.std || pq(t.std) || stdOf(c, S.per)};
    });
  }));
  if(!sheetsUsed.length){ alert('Chưa chọn mẫu cho sheet nào.'); return; }
  const list = Object.values(people).map(P0 => impCalc(c, P0, s, p, minW));
  IMP.result = {co:c.id, per:S.per, list, sheetsUsed};
  render(); toast('Đã đối chiếu '+list.length+' người');
}
function impCalc(c, P0, s, p, minW){
  const emp = P0.emp || findEmp(c, P0.code, P0.name);   // P0.emp: NV tạm khi nhập file (chưa có trong danh sách)
  const method = emp ? contractTax(emp) : 'prog';
  const sal = P0.sal; const pmv = {}; const reasons = [];
  let grossS=0, exS=0, bhBase=0, bhxh=0, bhyt=0, bhtn=0, union=0, gt=0, tnctS=0;
  if(sal){
    const hasCalc = sal.base!=null && sal.days!=null;
    const main = hasCalc ? sal.base/(sal.std||26)*(sal.days + (sal.leave||0)) : (sal.dn.main||0);
    pmv.main = R(main);
    const inc = sal.incomes.reduce((a,x)=>a+x.amt,0);
    grossS = pmv.main + inc + sal.ot;
    exS = (s.otFull ? sal.ot : 0);
    sal.incomes.forEach(x => { if(x.tax==='exempt') exS += x.amt; else if(x.tax==='cap') exS += Math.min(x.amt, x.cap||0); else if(x.tax==='anca') exS += Math.min(x.amt, p.anCa); });
    const join = emp ? emp.joinBH : (sal.dn.bhxh!=null ? sal.dn.bhxh>0 : true);
    if(join){
      bhBase = sal.bhSalary!=null && sal.bhSalary>0 ? sal.bhSalary : (sal.base||pmv.main) + sal.incomes.filter(x=>x.bh).reduce((a,x)=>a+x.amt,0);
      if(s.floorMin) bhBase = Math.max(bhBase, minW);
      const bX = Math.min(bhBase, 20*p.ref), bT = Math.min(bhBase, 20*minW);
      bhxh = R(bX*s.nld.bhxh/100); bhyt = (!emp || emp.bhyt!==false) ? R(bX*s.nld.bhyt/100) : 0; bhtn = R(bT*s.nld.bhtn/100);
      if(emp && emp.union) union = R(Math.min(bX*s.unionRate/100, 0.1*p.ref));
    }
    tnctS = Math.max(0, R(grossS - exS));
  }
  const bhTotal = bhxh+bhyt+bhtn;
  const deps = sal && sal.deps!=null ? sal.deps : (emp ? pq(emp.deps) : 0);
  if(method==='prog') gt = ((!emp || emp.selfDeduct!==false) ? s.selfDed : 0) + deps*s.depDed;
  const charity = sal ? sal.charity : 0;
  // thưởng tách riêng
  let grossB=0, exB=0;
  P0.bonus.forEach(b => { b.g = b.incomes.reduce((a,x)=>a+x.amt,0) + b.ot; let ex = 0; b.incomes.forEach(x=>{ if(x.tax==='exempt') ex+=x.amt; else if(x.tax==='cap') ex+=Math.min(x.amt,x.cap||0); }); b.ex = ex; grossB += b.g; exB += ex; });
  const tnctB = Math.max(0, grossB - exB);
  let taxS=0, taxAll=0, tnttS=0, tnttAll=0;
  if(method==='prog'){
    tnttS = Math.max(0, tnctS - bhTotal - gt - charity); taxS = R(progTax(tnttS));
    tnttAll = Math.max(0, tnctS + tnctB - bhTotal - gt - charity); taxAll = R(progTax(tnttAll));
  } else if(method==='flat'){
    taxS = (emp && emp.commit08) || grossS < flatMin(emp, p) ? 0 : R(tnctS*s.flat/100);
    taxAll = taxS + P0.bonus.reduce((a,b)=>a + ((emp&&emp.commit08)||b.g<flatMin(emp, p) ? 0 : R(Math.max(0,b.g-b.ex)*s.flat/100)), 0);
    tnttS = tnctS; tnttAll = tnctS + tnctB;
  } else if(method==='nonres'){ taxS = R(tnctS*s.nonres/100); taxAll = R((tnctS+tnctB)*s.nonres/100); tnttS = tnctS; tnttAll = tnctS+tnctB; }
  const taxB = taxAll - taxS;
  Object.assign(pmv, {gross:R(grossS), bhxh, bhyt, bhtn, bhTotal, union, giamTru:gt, tnct:tnctS, tntt:R(tnttS), tax:taxS});
  if(sal) pmv.net = R(grossS - bhTotal - union - taxS - sal.advance - sal.dedOther);
  // phân bổ thuế thưởng cho từng bảng thưởng theo tỷ lệ thu nhập chịu thuế
  P0.bonus.forEach(b => { const share = tnctB>0 ? Math.max(0,b.g-b.ex)/tnctB : 0; b.pm = {gross:R(b.g), tax:R(taxB*share)}; b.pm.net = b.pm.gross - b.pm.tax; });
  // so sánh
  const tol = S.tol ?? 1000; const diffs = {};
  if(sal) CHECK_FIELDS.forEach(([f]) => { if(sal.dn[f]!=null && pmv[f]!=null){ const d = sal.dn[f]-pmv[f]; if(Math.abs(d)>tol) diffs[f] = d; } });
  const bDiffs = P0.bonus.map(b => { const o = {}; ['gross','tax','net'].forEach(f=>{ if(b.dn[f]!=null){ const d = b.dn[f]-b.pm[f]; if(Math.abs(d)>tol) o[f]=d; } }); return o; });
  // lý do
  if(sal){
    const dn = sal.dn;
    if(diffs.main) reasons.push('Lương theo công khác: PM tính = lương CB / '+String(sal.std).replace('.',',')+' công chuẩn × (công TT + phép)');
    if(diffs.bhxh!=null || diffs.bhTotal!=null){
      const dnBase = dn.bhxh!=null ? dn.bhxh/(s.nld.bhxh/100) : null;
      if(dnBase!=null && dnBase < minW - 1000) reasons.push(`Lương đóng BH của DN (${m0(dnBase)}) thấp hơn lương tối thiểu vùng ${c.region} (${m0(minW)})`);
      else if(dnBase!=null && dnBase > 20*p.ref + 1000) reasons.push(`Lương đóng BH vượt trần 20 lần mức tham chiếu (${m0(20*p.ref)})`);
      else reasons.push('Căn cứ hoặc tỷ lệ đóng BH khác (kiểm tra phụ cấp có tính BH, lương đóng BH)');
    }
    if(diffs.giamTru!=null && method==='prog'){
      const old = 11000000 + deps*4400000;
      if(Math.abs(dn.giamTru - old) <= tol) reasons.push('Đang dùng mức giảm trừ cũ 11 triệu / 4,4 triệu (từ 01/01/2026 là 15,5 triệu / 6,2 triệu)');
      else { const dd = (dn.giamTru - s.selfDed)/s.depDed; reasons.push(Number.isInteger(Math.round(dd*100)/100) && dd>=0 ? `Số người phụ thuộc khác (DN tính ${dd}, PM ${deps})` : 'Giảm trừ gia cảnh khác'); }
    }
    if(diffs.tnct!=null){
      const d = diffs.tnct;
      const anca = sal.incomes.filter(x=>x.tax==='anca').reduce((a,x)=>a+Math.min(x.amt,p.anCa),0);
      const ancaOld = sal.incomes.filter(x=>x.tax==='anca').reduce((a,x)=>a+Math.max(0, Math.min(x.amt,p.anCa)-730000),0);
      if(sal.ot && Math.abs(d - sal.ot) <= tol) reasons.push(`Chưa miễn thuế tiền tăng ca, làm đêm ${m0(sal.ot)} (miễn toàn bộ từ kỳ tính thuế 2026)`);
      else if(anca && Math.abs(d - anca) <= tol) reasons.push('Đang tính thuế cả tiền ăn ca trong mức được miễn');
      else if(ancaOld && Math.abs(d - ancaOld) <= tol) reasons.push(`Ăn ca đang miễn theo mức cũ 730.000 (từ 01/7/2026 là ${m0(p.anCa)})`);
      else if(diffs.gross!=null && Math.abs(d - diffs.gross) <= tol) reasons.push('Lệch do tổng thu nhập lệch');
      else reasons.push('Thu nhập chịu thuế khác (kiểm tra các khoản miễn thuế)');
    }
    if(diffs.tax!=null){
      if(dn.tntt!=null && Math.abs(R(progTaxWith(dn.tntt, OLD7)) - dn.tax) <= tol && method==='prog') reasons.push('Thuế đang tính theo biểu 7 bậc cũ (từ 2026 áp dụng biểu 5 bậc)');
      else if(dn.tntt!=null && Math.abs(R(progTax(dn.tntt)) - dn.tax) <= tol) reasons.push('Công thức thuế đúng, lệch do thu nhập tính thuế lệch');
      else if(method!=='prog') reasons.push(TAXM[method]+(emp?'':' (theo hồ sơ NV)')+' – DN tính khác');
      else reasons.push('Thuế TNCN khác');
    }
    if(diffs.net!=null && Object.keys(diffs).length===1) reasons.push('Công thức thực lĩnh khác (kiểm tra tạm ứng, khấu trừ)');
  }
  if(P0.bonus.length && taxB>0){
    const dnB = P0.bonus.reduce((a,b)=>a+(b.dn.tax||0),0);
    if(Math.abs(dnB - taxB) > tol) reasons.push(dnB===0 ? `Chưa khấu trừ thuế trên thưởng: thưởng ${m0(grossB)} phải cộng với lương tháng để tính thuế → thuế thưởng ${m0(taxB)}` : `Thuế trên bảng thưởng: DN ${m0(dnB)}, đúng là ${m0(taxB)} (= thuế tính trên lương + thưởng − thuế trên lương)`);
  }
  if(!sal && P0.bonus.length) reasons.push('Không tìm thấy người này trong bảng lương – thuế thưởng tính riêng');
  const bad = Object.keys(diffs).length + bDiffs.reduce((a,o)=>a+Object.keys(o).length,0);
  return {key:P0.key, code:P0.code, name:P0.name, emp: emp?emp.id:null, method, sal, pm:pmv, diffs, bonus:P0.bonus, bDiffs, reasons, bad, taxB, taxAll, grossB, deps};
}
