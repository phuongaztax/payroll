/* features/payroll/imported.js
 * Tab Bảng lương – kỳ NHẬP TỪ FILE DN (pr.src==='import'): bảng chỉ đọc, giữ đúng số DN,
 * cột khoản thu nhập theo file, cột lệch so với luật (thuế, thực lĩnh) kèm nguyên nhân.
 * Phụ thuộc: engine/payroll-store (sumLines), ui/shell; dữ liệu do features/import/to-payroll.js tạo
 */
function vPayrollImported(v, c, pr){
  const lines = pr.snap || [];
  const tot = sumLines(lines);
  const labels = [];
  lines.forEach(L => (L.k.inc||[]).forEach(([lb]) => { if(!labels.includes(lb)) labels.push(lb); }));
  const incOf = (L, lb) => { const x = (L.k.inc||[]).find(y=>y[0]===lb); return x ? x[1] : 0; };
  const lawTax = lines.reduce((a,L)=>a+((L.k.law||{}).tax||0),0);
  const nDiff = lines.filter(L=>L.k.diffs && Object.keys(L.k.diffs).length).length;
  const dCell = (dn, law) => { const d = dn - (law||0); return Math.abs(d) > 1000 ? `<td class="n" style="background:#fee2e2;color:#991b1b" title="DN ${m0(dn)} • luật ${m0(law)}">${m0(d)}</td>` : '<td class="n" style="color:#aaa">0</td>'; };
  const missing = empsMissingId(c, lines.map(L=>L.emp.id));
  let h = `<div class="kpi">
    <div>Số người<b>${lines.length}</b></div><div>Tổng thu nhập<b>${m0(tot.gross)}</b></div><div>BH NLĐ đóng<b>${m0(tot.bhNLD)}</b></div>
    <div>Thuế TNCN (DN)<b>${m0(tot.tax)}</b></div><div>Thuế theo luật<b style="${Math.abs(lawTax-tot.tax)>1000?'color:#b91c1c':''}">${m0(lawTax)}</b></div><div>Thực lĩnh<b>${m0(tot.net)}</b></div></div>
  <div class="card"><div class="bar"><h3 style="margin:0;flex:1">Bảng lương tháng ${perLabel(S.per)} <span class="tag w">Đã chốt</span> <span class="tag">Nhập từ file DN</span></h3>
    <button class="btn" onclick="exportPayroll()">Xuất Excel</button><button class="btn red" onclick="deletePayroll()">Xóa kỳ</button></div>
    <p class="note">Số liệu giữ nguyên như file ${pr.file?'<b>'+esc(pr.file)+'</b>':'của doanh nghiệp'}. Muốn sửa: sửa file rồi nhập lại (tab Nhập &amp; kiểm tra mẫu DN). Cột <b>Lệch</b> = số DN − số tính theo luật hiện hành (đỏ khi lệch quá 1.000 đ); rê chuột vào ô ghi chú để xem nguyên nhân. ${nDiff?`<b>${nDiff}</b> người có chênh lệch.`:''}</p>
    ${missing.length?`<p class="note" style="color:#b91c1c">⚠ ${missing.length} nhân viên chưa khai báo MST / số CCCD (${missing.slice(0,8).map(e=>esc(e.name)).join(', ')}${missing.length>8?'…':''}). Cần khai báo trước khi lập tờ khai và quyết toán. <a href="#" onclick="S.tab='emps';render();return false">Mở danh sách nhân viên</a></p>`:''}
    <div class="tw"><table><thead><tr><th class="sticky">Họ tên</th><th>Loại HĐ</th><th>Công</th>
      ${labels.map(lb=>`<th>${esc(lb)}</th>`).join('')}<th>Tăng ca</th><th class="grp">Tổng thu nhập</th><th class="grp">TN chịu thuế</th><th class="grp">Lương đóng BH</th>
      <th class="grp">BH NLĐ</th><th class="grp">Giảm trừ GC</th><th class="grp">TN tính thuế</th><th class="grp">Thuế TNCN</th><th class="grp">Thực lĩnh</th>
      <th class="grp">DN đóng BH</th><th>Lệch thuế</th><th>Lệch thực lĩnh</th><th style="min-width:220px">Ghi chú</th></tr></thead><tbody>`;
  lines.forEach(L => {
    const e = L.emp, k = L.k, law = k.law || {};
    const why = (k.reasons||[]).join(' • ');
    h += `<tr><td class="sticky"><b>${esc(e.name)}</b>${e.position?`<br><small style="color:#888">${esc(e.position)}</small>`:''}</td>
      <td title="${esc((CONTRACTS[e.contract]||{}).t||'')}"><span class="tag">${esc(TAXM[k.method]||k.method)}</span></td><td class="n">${money(k.paid)}</td>
      ${labels.map(lb=>`<td class="n">${m0(incOf(L, lb))}</td>`).join('')}<td class="n">${m0(k.otTotal)}</td>
      <td class="n"><b>${m0(k.gross)}</b></td><td class="n">${m0(k.tnct)}</td><td class="n">${m0(k.bhBase)}</td><td class="n">${m0(k.bhNLD)}</td><td class="n">${m0(k.giamTru)}</td>
      <td class="n">${m0(k.tntt)}</td><td class="n"><b>${m0(k.tax)}</b></td><td class="n"><b>${m0(k.net)}</b></td><td class="n">${m0(k.bhDN+k.kpcd)}</td>
      ${dCell(k.tax, law.tax)}${dCell(k.net, law.net)}
      <td style="white-space:normal;font-size:12px;max-width:340px" title="${esc(why)}">${esc(why.length>120?why.slice(0,120)+'…':why)}</td></tr>`;
  });
  h += `<tr class="tot"><td class="sticky">Cộng</td><td></td><td></td>${labels.map(lb=>`<td class="n">${m0(lines.reduce((a,L)=>a+incOf(L, lb),0))}</td>`).join('')}
    <td class="n">${m0(tot.otTotal)}</td><td class="n">${m0(tot.gross)}</td><td class="n">${m0(tot.tnct)}</td><td class="n">${m0(tot.bhBase)}</td><td class="n">${m0(tot.bhNLD)}</td><td class="n">${m0(tot.giamTru)}</td>
    <td class="n">${m0(tot.tntt)}</td><td class="n">${m0(tot.tax)}</td><td class="n">${m0(tot.net)}</td><td class="n">${m0(tot.bhDN+tot.kpcd)}</td>
    <td class="n">${m0(tot.tax-lawTax)}</td><td class="n">${m0(tot.net-lines.reduce((a,L)=>a+((L.k.law||{}).net||0),0))}</td><td></td></tr></tbody></table></div></div>`;
  v.innerHTML = h;
}
