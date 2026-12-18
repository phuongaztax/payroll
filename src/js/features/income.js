/* features/income.js
 * Tab "Thu nhập NV": chọn một nhân viên, xem thu nhập – BH – thuế – thực lĩnh từng tháng trong năm của kỳ đang chọn,
 * cộng theo quý và cả năm (cùng nguồn số với Báo cáo thuế và Quyết toán: payrollLines).
 * State: S.incEmp (id NV đang xem). Chỉ đọc, không sửa dữ liệu bảng lương.
 * Phụ thuộc: engine/payroll-store (payrollLines), engine/period (perLabel), core/constants (CONTRACTS, TAXM), ui/xlsx
 */
const INC_F = ['gross','exempt','tnct','bhNLD','giamTru','tntt','tax','net'];

/* Các dòng của 1 NV trong năm y: [{per, m, lines:[L]}] đủ 12 tháng (tháng không có dòng: lines rỗng, has: kỳ có bảng lương) */
function incYear(c, empId, y){
  const out = [];
  for(let m = 1; m <= 12; m++){
    const per = `${y}-${String(m).padStart(2,'0')}`;
    out.push({per, m, has: !!c.payrolls[per], lines: payrollLines(c, per).filter(L => L.emp.id === empId)});
  }
  return out;
}
function incSum(lines){ const t = {}; INC_F.forEach(f => t[f] = 0); lines.forEach(L => INC_F.forEach(f => t[f] += L.k[f]||0)); return t; }

/* Danh sách NV để chọn: người có thu nhập trong năm trước, theo tên */
function incEmpList(c, y){
  const has = new Set();
  for(let m = 1; m <= 12; m++) payrollLines(c, `${y}-${String(m).padStart(2,'0')}`).forEach(L => has.add(L.emp.id));
  const byName = (a, b) => a.name.localeCompare(b.name, 'vi');
  return {has, list: [...c.employees.filter(e => has.has(e.id)).sort(byName), ...c.employees.filter(e => !has.has(e.id)).sort(byName)]};
}

function vIncome(v, c){
  const y = S.per.slice(0,4);
  const {has, list} = incEmpList(c, y);
  if(!list.length){ v.innerHTML = `<div class="card"><h3>Thu nhập theo nhân viên</h3><p>Công ty chưa có nhân viên.</p></div>`; return; }
  if(!list.find(e => e.id === S.incEmp)) S.incEmp = list[0].id;
  const e = list.find(x => x.id === S.incEmp), idx = list.indexOf(e);
  const months = incYear(c, e.id, y);
  const all = months.flatMap(x => x.lines), tot = incSum(all);
  const nM = months.filter(x => x.lines.length).length;
  const cell = t => INC_F.map(f => `<td class="n">${m0(t[f])}</td>`).join('');
  let body = '';
  [0,1,2,3].forEach(qi => {
    const ms = months.slice(qi*3, qi*3+3);
    ms.forEach(x => {
      if(!x.lines.length){ body += `<tr class="mu0"><td>${perLabel(x.per)}</td><td colspan="${INC_F.length+1}" class="mu">${x.has ? 'Không có thu nhập trong kỳ' : 'Chưa có bảng lương'}</td></tr>`; return; }
      x.lines.forEach((L, i) => {
        const ct = CONTRACTS[L.emp.contract], lawTax = L.k.law ? L.k.law.tax : null;
        const flag = lawTax!=null && Math.abs(lawTax - (L.k.whole || L.k).tax) > 1 ? ` <span class="tag w" title="Thuế tính theo luật: ${m0(lawTax)}">lệch luật</span>` : '';
        const bd = L.board === 'bonus' ? ' <span class="tag">Bảng thưởng</span>' : '';
        body += `<tr><td>${i ? '' : perLabel(x.per)}</td><td>${esc(ct ? ct.t : L.emp.contract||'')}${bd}${flag}</td>${cell(L.k)}</tr>`;
      });
    });
    const ql = ms.flatMap(x => x.lines);
    if(ql.length) body += `<tr class="sub"><td colspan="2">Cộng quý ${['I','II','III','IV'][qi]}</td>${cell(incSum(ql))}</tr>`;
  });
  const opt = list.map(x => `<option value="${x.id}" ${x.id===e.id?'selected':''}>${esc(x.name)}${x.mst||x.code ? ' – '+esc(x.mst||x.code) : ''}${has.has(x.id)?'':' (không có TN năm '+y+')'}</option>`).join('');
  v.innerHTML = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">Thu nhập theo nhân viên – năm ${y}</h3>
      <button class="btn" onclick="incGo(-1)" ${idx?'':'disabled'} title="Nhân viên trước">◀</button>
      <select id="incSel" class="incsel">${opt}</select>
      <button class="btn" onclick="incGo(1)" ${idx<list.length-1?'':'disabled'} title="Nhân viên sau">▶</button>
      <button class="btn" onclick="exportIncome()">Xuất Excel</button><button class="btn" onclick="printTaxCert()" title="In chứng từ khấu trừ thuế TNCN năm ${y} của nhân viên này">In chứng từ khấu trừ thuế</button></div>
    <p class="note">${esc(e.name)} · MST/CCCD: ${esc(e.mst||e.code||'chưa khai')} · ${esc(e.position||'')} · Số liệu lấy từ bảng lương từng kỳ (kỳ đã chốt lấy đúng số đã chốt), cùng nguồn với Báo cáo thuế và Quyết toán năm. Đổi năm bằng ô Kỳ lương phía trên.</p>
    <div class="kpi"><div>Số tháng có thu nhập<b>${nM}</b></div><div>Tổng thu nhập<b>${m0(tot.gross)}</b></div><div>TN chịu thuế<b>${m0(tot.tnct)}</b></div><div>Thuế TNCN đã khấu trừ<b>${m0(tot.tax)}</b></div><div>Thực lĩnh<b>${m0(tot.net)}</b></div></div>
    <div class="tw"><table class="inc"><thead><tr><th>Tháng</th><th>Loại HĐ</th><th>Tổng thu nhập</th><th>Miễn thuế</th><th>TN chịu thuế</th><th>BH NLĐ</th><th>Giảm trừ GC</th><th>TN tính thuế</th><th>Thuế TNCN</th><th>Thực lĩnh</th></tr></thead>
    <tbody>${body}<tr class="tot"><td colspan="2">Cả năm ${y}</td>${cell(tot)}</tr></tbody></table></div></div>`;
  $('#incSel').onchange = ev => { S.incEmp = ev.target.value; render(); };
}
function incGo(d){
  const c = co(); const {list} = incEmpList(c, S.per.slice(0,4));
  const i = list.findIndex(x => x.id === S.incEmp) + d;
  if(list[i]){ S.incEmp = list[i].id; render(); }
}
function exportIncome(){
  if(!needX()) return; const c = co(), y = S.per.slice(0,4);
  const e = c.employees.find(x => x.id === S.incEmp); if(!e) return;
  const head = ['Tháng','Loại HĐ','Tổng thu nhập','Miễn thuế','TN chịu thuế','BH NLĐ','Giảm trừ GC','TN tính thuế','Thuế TNCN','Thực lĩnh'];
  const rows = [];
  incYear(c, e.id, y).forEach(x => x.lines.forEach(L => rows.push([perLabel(x.per), (CONTRACTS[L.emp.contract]||{}).t||'', ...INC_F.map(f => L.k[f]||0)])));
  const t = incSum(incYear(c, e.id, y).flatMap(x => x.lines));
  rows.push(['Cả năm '+y, '', ...INC_F.map(f => t[f])]);
  const ws = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()], [`THU NHẬP NĂM ${y} – ${e.name.toUpperCase()} – MST/CCCD: ${e.mst||e.code||''}`], [], head, ...rows]);
  ws['!cols'] = head.map((h,i) => ({wch: i===1 ? 26 : 14})); numFmt(ws, 4, 4+rows.length, 2, head.length-1);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'ThuNhap'); XLSX.writeFile(wb, `Thu_nhap_${y}_${slug(e.name)}.xlsx`);
}
