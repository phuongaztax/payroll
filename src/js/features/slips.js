/* features/slips.js
 * Tab Phiếu lương: HTML phiếu, in, xuất Excel từng người.
 * Phụ thuộc: engine/payroll-store, ui/xlsx
 */
/* ================= TAB PHIẾU LƯƠNG ================= */
function slipHTML(c, L){
  const e = L.emp, k = L.k;
  const row = (t, v, b) => `<tr><td>${t}</td><td class="n" style="text-align:right">${b?'<b>':''}${m0(v)}${b?'</b>':''}</td></tr>`;
  const allowRows = c.items.filter(i=>i.kind!=='ded' && k.items[i.id]).map(i=>row(i.name, k.items[i.id])).join('');
  const dedRows = c.items.filter(i=>i.kind==='ded' && k.items[i.id]).map(i=>row(i.name, k.items[i.id])).join('');
  return `<div class="slip"><div style="font-size:12px;color:#555">${esc(c.name)}</div>
    <h4>PHIẾU LƯƠNG THÁNG ${perLabel(S.per)}</h4>
    <p style="margin:6px 0 8px;font-size:13px">Họ tên: <b>${esc(e.name)}</b> • Mã: ${esc(e.code)} • ${esc(e.position||'')}<br>Ngày công: ${String(k.days).replace('.',',')} • Phép/Lễ: ${k.leave}${e.bank?' • TK: '+esc(e.bank):''}</p>
    <div class="two"><table><tr><td colspan="2"><b>THU NHẬP</b></td></tr>${row('Lương chính', k.main)}${allowRows}${k.otTotal?row('Tăng ca, làm đêm', k.otTotal):''}${k.kpi?row('Thưởng KPI', k.kpi):''}${k.comm?row('Hoa hồng', k.comm):''}${row('Tổng thu nhập', k.gross, 1)}</table>
    <table><tr><td colspan="2"><b>KHẤU TRỪ</b></td></tr>${k.bhNLD?row('BHXH', k.nBHXH)+row('BHYT', k.nBHYT)+row('BHTN', k.nBHTN):''}${k.union?row('Đoàn phí công đoàn', k.union):''}${row('Thuế TNCN', k.tax)}${k.advance?row('Tạm ứng', k.advance):''}${dedRows}
    ${row('Tổng khấu trừ', k.bhNLD+k.union+k.tax+k.advance+k.ded, 1)}</table></div>
    <p style="font-size:15px;margin:10px 0 0;text-align:right">THỰC LĨNH: <b style="color:#0f766e">${m0(k.net)} đ</b></p></div>`;
}
function vSlips(v, c){
  const lines = payrollLines(c, S.per);
  if(!lines.length){ v.innerHTML = `<div class="card"><p class="note">Chưa có bảng lương tháng ${perLabel(S.per)}.</p></div>`; return; }
  v.innerHTML = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">Phiếu lương tháng ${perLabel(S.per)} (${lines.length} người)</h3>
    <button class="btn pri" onclick="printSlips()">In tất cả</button><button class="btn" onclick="exportSlips()">Xuất Excel (mỗi người 1 sheet)</button></div>
    <div class="slipgrid">${lines.map(L=>slipHTML(c,L)).join('')}</div></div>`;
}
function printSlips(){
  const c = co(); $('#printArea').innerHTML = payrollLines(c, S.per).map(L=>slipHTML(c,L)).join('');
  try{ window.print(); }catch(e){ alert('Trình duyệt không cho in trực tiếp. Hãy dùng "Xuất Excel".'); }
}
function exportSlips(){
  if(!needX()) return; const c = co(); const wb = XLSX.utils.book_new(); const used = {};
  payrollLines(c, S.per).forEach(L => {
    const e = L.emp, k = L.k;
    const a = [[c.name],['PHIẾU LƯƠNG THÁNG '+perLabel(S.per)],[],['Họ tên', e.name],['Mã NV/CCCD', e.code],['Chức vụ', e.position||''],['Ngày công', k.days],['Phép/Lễ', k.leave],[],['THU NHẬP',''],['Lương chính', k.main]];
    c.items.filter(i=>i.kind!=='ded' && k.items[i.id]).forEach(i=>a.push([i.name, k.items[i.id]]));
    if(k.otTotal) a.push(['Tăng ca, làm đêm', k.otTotal]); if(k.kpi) a.push(['Thưởng KPI', k.kpi]); if(k.comm) a.push(['Hoa hồng', k.comm]);
    a.push(['Tổng thu nhập', k.gross],[],['KHẤU TRỪ',''],['BHXH', k.nBHXH],['BHYT', k.nBHYT],['BHTN', k.nBHTN]);
    if(k.union) a.push(['Đoàn phí', k.union]); a.push(['Thuế TNCN', k.tax]); if(k.advance) a.push(['Tạm ứng', k.advance]);
    c.items.filter(i=>i.kind==='ded' && k.items[i.id]).forEach(i=>a.push([i.name, k.items[i.id]]));
    a.push([],['THỰC LĨNH', k.net]);
    const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols']=[{wch:28},{wch:18}]; numFmt(ws, 0, a.length, 1, 1);
    let n = slug(e.name).slice(0,25)||'NV'; if(used[n]) n += '_'+(++used[n]); else used[n]=1;
    XLSX.utils.book_append_sheet(wb, ws, n);
  });
  XLSX.writeFile(wb, `Phieu_luong_${S.per}_${slug(c.name)}.xlsx`);
}
