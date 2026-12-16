/* features/import/result.js
 * Kiểm tra mẫu DN – bảng kết quả, thêm NV thiếu, xuất báo cáo kiểm tra.
 * Phụ thuộc: check, ui/xlsx
 */
function impResultHTML(c){
  const R0 = IMP.result, L = R0.list;
  const nBad = L.filter(x=>x.bad).length;
  const sumD = f => L.reduce((a,x)=>a+(x.sal&&x.sal.dn[f]!=null? x.sal.dn[f]-(x.pm[f]||0):0),0);
  const taxBonusMissing = L.reduce((a,x)=>a + x.taxB - x.bonus.reduce((b,y)=>b+(y.dn.tax||0),0), 0);
  const fields = CHECK_FIELDS.filter(([f]) => L.some(x=>x.sal && x.sal.dn[f]!=null));
  const cell = (dn, pmv, d) => dn==null ? `<td class="n" style="color:#aaa">${pmv!=null?m0(pmv):''}</td>` : `<td class="n" style="${d!=null?'background:#fee2e2;color:#991b1b;font-weight:600':''}" title="DN: ${m0(dn)} | PM: ${m0(pmv)}${d!=null?' | Lệch: '+m0(d):''}">${m0(dn)}${d!=null?`<br><small>PM: ${m0(pmv)}</small>`:''}</td>`;
  const bonusSheets = [...new Set(L.flatMap(x=>x.bonus.map(b=>b.sheet)))];
  let h = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">3. Kết quả đối chiếu – kỳ ${perLabel(R0.per)}</h3>
    <button class="btn" onclick="impExportReport()">Xuất báo cáo kiểm tra (Excel)</button>
    <button class="btn pri" onclick="impExportFormula()">Xuất file mẫu DN kèm công thức chuẩn</button>
    ${L.some(x=>!x.emp)?`<button class="btn" onclick="impAddEmps()">Thêm ${L.filter(x=>!x.emp).length} NV chưa có vào danh sách</button>`:''}</div>
    <div class="kpi"><div>Số người<b>${L.length}</b></div><div>Số người có sai lệch<b style="color:${nBad?'#b91c1c':'#0f766e'}">${nBad}</b></div>
    <div>Lệch BH NLĐ (DN − PM)<b>${m0(sumD('bhTotal')||(sumD('bhxh')+sumD('bhyt')+sumD('bhtn')))}</b></div><div>Lệch thuế bảng lương<b>${m0(sumD('tax'))}</b></div>
    ${bonusSheets.length?`<div>Thuế trên thưởng còn thiếu<b>${m0(taxBonusMissing)}</b></div>`:''}<div>Lệch thực lĩnh<b>${m0(sumD('net'))}</b></div></div>
    ${L.some(x=>!x.emp)?`<p class="note" style="color:#b45309">${L.filter(x=>!x.emp).length} người chưa có trong danh sách nhân viên → tạm coi là HĐLĐ từ 3 tháng, tính thuế lũy tiến, có giảm trừ bản thân. Thêm vào danh sách và khai đúng loại HĐ, làm nhiều nơi, cam kết 08… rồi đối chiếu lại để chính xác hơn.</p>`:''}
    <p class="note">Ô đỏ: số DN tính khác số phần mềm tính quá dung sai (dòng nhỏ là số đúng theo phần mềm). Ô xám: DN không có cột này, chỉ hiện số phần mềm tính. Thuế thưởng = thuế tính trên (lương + thưởng) − thuế trên lương, chia cho các bảng thưởng theo tỷ lệ.</p>
    <div class="tw"><table><thead><tr><th class="sticky">Họ tên</th><th>Kết quả</th>${fields.map(([,,t])=>`<th>${t}</th>`).join('')}
    ${bonusSheets.map(n=>`<th class="grp">${esc(n)}<br><small>thưởng</small></th><th class="grp">Thuế thưởng</th>`).join('')}<th style="min-width:340px">Nguyên nhân / ghi chú</th></tr></thead><tbody>`;
  L.forEach(x => {
    h += `<tr><td class="sticky"><b>${esc(x.name)}</b><br><small style="color:#888">${esc(x.code)}</small></td>
      <td class="c">${x.bad?`<span class="tag w" style="background:#fee2e2;color:#991b1b">${x.bad} lệch</span>`:'<span class="tag">Khớp</span>'}</td>
      ${fields.map(([f])=> x.sal ? cell(x.sal.dn[f], x.pm[f], x.diffs[f]) : '<td></td>').join('')}
      ${bonusSheets.map(n=>{ const i = x.bonus.findIndex(b=>b.sheet===n); if(i<0) return '<td></td><td></td>'; const b = x.bonus[i]; return `<td class="n">${m0(b.pm.gross)}</td>${cell(b.dn.tax, b.pm.tax, x.bDiffs[i].tax)}`; }).join('')}
      <td style="white-space:normal;font-size:12px">${x.reasons.map(r=>'• '+esc(r)).join('<br>')}</td></tr>`;
  });
  return h + `</tbody></table></div></div>`;
}
function impAddEmps(){
  const c = co(); let n=0;
  IMP.result.list.filter(x=>!x.emp).forEach(x => {
    const e = newEmp({code:x.code, name:x.name, baseSalary: x.sal&&x.sal.base||0, bhSalary: x.sal&&x.sal.bhSalary||0, deps: x.deps||0, contract:'xdth'});
    c.employees.push(e); x.emp = e.id; n++;
  });
  save(); render(); toast(`Đã thêm ${n} nhân viên – vào tab Nhân viên để bổ sung loại HĐ, NPT…`);
}
function impExportReport(){
  if(!needX()) return; const c = co(), R0 = IMP.result;
  const rows = [];
  R0.list.forEach(x => {
    if(x.sal) CHECK_FIELDS.forEach(([f,,t]) => { if(x.sal.dn[f]!=null) rows.push([x.name, x.code, x.sal.sheet, t, x.sal.dn[f], x.pm[f], x.sal.dn[f]-x.pm[f], x.diffs[f]!=null?'LỆCH':'Khớp']); });
    x.bonus.forEach((b,i) => ['gross','tax','net'].forEach(f => { if(b.dn[f]!=null) rows.push([x.name, x.code, b.sheet, {gross:'Tổng thưởng',tax:'Thuế TNCN trên thưởng',net:'Thực nhận thưởng'}[f], b.dn[f], b.pm[f], b.dn[f]-b.pm[f], x.bDiffs[i][f]!=null?'LỆCH':'Khớp']); }));
  });
  const ws = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()],['BÁO CÁO KIỂM TRA BẢNG LƯƠNG, BẢNG THƯỞNG THÁNG '+perLabel(R0.per)],[],['Họ tên','Mã/CCCD','Sheet','Chỉ tiêu','Doanh nghiệp tính','Tính lại đúng','Chênh lệch','Kết quả'], ...rows]);
  ws['!cols'] = [{wch:24},{wch:15},{wch:18},{wch:22},{wch:16},{wch:16},{wch:14},{wch:9}]; numFmt(ws, 4, 4+rows.length, 4, 6);
  const sum = [['Họ tên','Mã/CCCD','Số chỉ tiêu lệch','Nguyên nhân / ghi chú'], ...R0.list.map(x=>[x.name, x.code, x.bad, x.reasons.join('\n')])];
  const ws2 = XLSX.utils.aoa_to_sheet([['TÓM TẮT NGUYÊN NHÂN SAI LỆCH – THÁNG '+perLabel(R0.per)],[], ...sum]); ws2['!cols']=[{wch:24},{wch:15},{wch:10},{wch:110}];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws2, 'TomTat'); XLSX.utils.book_append_sheet(wb, ws, 'ChiTiet');
  XLSX.writeFile(wb, `Kiem_tra_bang_luong_${R0.per}_${slug(c.name)}.xlsx`);
}
