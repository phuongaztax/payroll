/* engine/payroll-store.js
 * Truy xuất bảng lương: lấy/tạo kỳ, dòng tính sẵn (snapshot khi đã chốt), cộng tổng.
 * NV có mốc lương/HĐ giữa tháng (engine/history.js): mỗi đoạn một dòng, khóa rows: id NV (đoạn đầu), id NV~YYYY-MM-DD (đoạn sau).
 * Kỳ nhập file có pr.split (nhãn cột sang Bảng thưởng): dòng chốt được tách Lương/Thưởng khi đọc (engine/boards.js), snap giữ nguyên.
 * Phụ thuộc: calc, law, period, history, boards
 */
function getPayroll(c, per, create){
  if(!c.payrolls[per] && create){
    c.payrolls[per] = {rows:{}, locked:false};
  }
  const pr = c.payrolls[per];
  if(pr && !pr.locked){
    c.employees.forEach(e => {
      if(!activeIn(e, per)) return;
      const segs = empSegs(e, per);
      if(segs.length === 1){ if(!pr.rows[e.id]) pr.rows[e.id] = newRow(c, segs[0].e, per); return; }
      // Tách đoạn: đoạn sau lấy công chuẩn theo số ngày làm việc, đoạn đầu = phần còn lại
      let moved = 0;
      segs.slice(1).forEach(g => { if(pr.rows[g.key]) return; const r = newRow(c, g.e, per); if(g.e.payType !== 'khoan'){ r.days = segStd(c, per, g.d1, g.d2); moved += r.days; } pr.rows[g.key] = r; });
      if(!pr.rows[e.id]) pr.rows[e.id] = newRow(c, segs[0].e, per);
      const r0 = pr.rows[e.id]; if(moved && r0.days !== '') r0.days = Math.max(0, pq(r0.days) - moved);
    });
  }
  return pr;
}
function payrollLines(c, per){
  const pr = c.payrolls[per]; if(!pr) return [];
  if(pr.locked && pr.snap) return pr.split && pr.split.length ? boardSplit(pr.snap, pr.split) : pr.snap;
  return c.employees.filter(e => activeIn(e, per)).flatMap(e => {
    const segs = empSegs(e, per);
    if(segs.length === 1){ const r = pr.rows[e.id]; return r ? [{emp:snapEmp(segs[0].e), r, k:calc(c, segs[0].e, r, per)}] : []; }
    const out = []; let prior = null;
    segs.forEach((g, i) => {
      const r = pr.rows[g.key]; if(!r) return;
      const k = calc(c, g.e, r, per, {skipBH: i < segs.length-1, skipFixed: i < segs.length-1, prior});
      if(k.method === 'prog') prior = {pre:(prior ? prior.pre : 0) + k.tnct - k.bhNLD - k.giamTru - k.charity, tntt:(prior ? prior.tntt : 0) + k.tntt, tax:(prior ? prior.tax : 0) + k.tax};
      out.push({emp:snapEmp(g.e), r, k, key:g.key, seg:[g.d1, g.d2]});
    });
    return out;
  });
}
function snapEmp(e){ return {id:e.id, code:e.code, name:e.name, mst:e.mst, position:e.position, dept:e.dept, contract:e.contract, payType:e.payType, deps:e.deps, bank:e.bank, multiPlace:e.multiPlace}; }
function sumLines(lines){
  const t = {items:{}};
  const F = ['main','otTotal','kpi','comm','gross','bhBase','nBHXH','nBHYT','nBHTN','bhNLD','union','exempt','tnct','giamTru','tntt','tax','net','dBHXH','dBHYT','dBHTN','bhDN','kpcd','advance','ded','allow','otEx'];
  F.forEach(f=>t[f]=0);
  lines.forEach(L => { F.forEach(f => t[f] += L.k[f]||0); Object.entries(L.k.items).forEach(([a,b]) => t.items[a] = (t.items[a]||0)+b); });
  return t;
}
