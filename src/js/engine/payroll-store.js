/* engine/payroll-store.js
 * Truy xuất bảng lương: lấy/tạo kỳ, dòng tính sẵn (snapshot khi đã chốt), cộng tổng.
 * Phụ thuộc: calc, law, period
 */
function getPayroll(c, per, create){
  if(!c.payrolls[per] && create){
    c.payrolls[per] = {rows:{}, locked:false};
  }
  const pr = c.payrolls[per];
  if(pr && !pr.locked){
    c.employees.forEach(e => { if(activeIn(e, per) && !pr.rows[e.id]) pr.rows[e.id] = newRow(c, e, per); });
  }
  return pr;
}
function payrollLines(c, per){
  const pr = c.payrolls[per]; if(!pr) return [];
  if(pr.locked && pr.snap) return pr.snap;
  return c.employees.filter(e => pr.rows[e.id] && activeIn(e, per)).map(e => ({emp:snapEmp(e), r:pr.rows[e.id], k:calc(c, e, pr.rows[e.id], per)}));
}
function snapEmp(e){ return {id:e.id, code:e.code, name:e.name, mst:e.mst, position:e.position, dept:e.dept, contract:e.contract, payType:e.payType, deps:e.deps, bank:e.bank, multiPlace:e.multiPlace}; }
function sumLines(lines){
  const t = {items:{}};
  const F = ['main','otTotal','kpi','comm','gross','bhBase','nBHXH','nBHYT','nBHTN','bhNLD','union','exempt','tnct','giamTru','tntt','tax','net','dBHXH','dBHYT','dBHTN','bhDN','kpcd','advance','ded','allow','otEx'];
  F.forEach(f=>t[f]=0);
  lines.forEach(L => { F.forEach(f => t[f] += L.k[f]||0); Object.entries(L.k.items).forEach(([a,b]) => t.items[a] = (t.items[a]||0)+b); });
  return t;
}
