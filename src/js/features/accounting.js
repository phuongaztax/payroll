/* features/accounting.js
 * Tab "Hạch toán & chi trả": bút toán lương tháng, chi phí nhân công theo bộ phận, danh sách chi lương (chuyển khoản / tiền mặt).
 * Thiết lập tài khoản (chế độ kế toán, TK chi phí từng bộ phận) lưu ở c.acct.
 * Phụ thuộc: engine/journal (journal, costByDept, transferList, ACCT, acctOf, costAcct, acctGuess), engine/payroll-store, ui/shell, ui/xlsx
 */
function vAcct(v, c){
  const per = S.per, lines = payrollLines(c, per);
  if(!lines.length){ v.innerHTML = `<div class="card"><h3>Hạch toán & chi trả – ${esc(c.name)}</h3><p class="note">Chưa có bảng lương tháng ${perLabel(per)}.</p></div>`; return; }
  const J = journal(c, per), cd = costByDept(c, per), tl = transferList(c, per), A = J.A, pr = c.payrolls[per];
  const tc = cd.reduce((s, x) => ({gross:s.gross+x.gross, bhDN:s.bhDN+x.bhDN, kpcd:s.kpcd+x.kpcd, total:s.total+x.total, n:s.n+x.n}), {gross:0, bhDN:0, kpcd:0, total:0, n:0});
  const trow = (o, i) => `<tr><td class="c">${i+1}</td><td>${esc(o.emp.name)}</td><td>${esc(o.acc)}</td><td>${esc(o.bank)}</td><td class="n">${m0(o.amt)}</td></tr>`;
  v.innerHTML = `<div class="kpi"><div>Tổng chi phí nhân công<b>${m0(tc.total)}</b></div><div>Lương phải trả (Có 334)<b>${m0(J.c334.cr)}</b></div>
    <div>Chuyển khoản<b>${m0(tl.totBank)}</b></div><div>Tiền mặt<b>${m0(tl.totCash)}</b></div><div>Thuế TNCN (Có 3335)<b>${m0(lines.reduce((s, L) => s + L.k.tax, 0))}</b></div></div>
  <div class="card"><div class="bar"><h3 style="margin:0;flex:1">Bút toán tiền lương tháng ${perLabel(per)} ${pr.locked ? '<span class="tag ok">Đã chốt</span>' : '<span class="tag w">Chưa chốt</span>'}</h3>
    <button class="btn" onclick="openAcctSetup()">Thiết lập tài khoản</button><button class="btn pri" onclick="exportAcct()">Xuất Excel (bút toán + chi lương)</button></div>
    <p class="note">Chế độ: <b>${esc(A.t)}</b>. Bút toán lập từ bảng lương${pr.src === 'import' ? ' (số liệu của DN)' : ''}; TK chi phí theo bộ phận của nhân viên (chưa thiết lập thì phần mềm đoán theo tên bộ phận). Chi trả: NV có số tài khoản ở hồ sơ → ${A.bank}, còn lại → ${A.cash}.</p>
    ${J.diff ? `<p class="warnbox">⚠ Số liệu không khớp công thức thực lĩnh = tổng thu nhập − BH − đoàn phí − thuế − tạm ứng − khấu trừ: chênh ${m0(J.diff)} đ (đã ghi vào dòng "chênh lệch"). Kiểm tra lại bảng lương.</p>` : ''}
    ${tl.zero.length ? `<p class="warnbox">⚠ ${tl.zero.length} người có thực lĩnh âm (tạm ứng/khấu trừ vượt thu nhập), không đưa vào danh sách chi: ${tl.zero.map(o => esc(o.emp.name) + ' (' + m0(o.amt) + ')').join(', ')}.</p>` : ''}
    <div class="tw"><table class="jn"><thead><tr><th>STT</th><th>Diễn giải</th><th>TK Nợ</th><th>TK Có</th><th>Số tiền</th></tr></thead><tbody>
    ${J.rows.map((r, i) => `<tr><td class="c">${i+1}</td><td>${esc(r.t)}</td><td class="c"><b>${esc(r.d)}</b></td><td class="c"><b>${esc(r.cr)}</b></td><td class="n">${m0(r.amt)}</td></tr>`).join('')}
    <tr class="tot"><td></td><td>Cộng phát sinh</td><td></td><td></td><td class="n">${m0(J.debit)}</td></tr></tbody></table></div></div>
  <div class="card"><h3>Chi phí nhân công theo bộ phận</h3>
    <div class="tw"><table><thead><tr><th>Bộ phận</th><th>TK chi phí</th><th>Số người</th><th>Lương, phụ cấp</th><th>BH DN đóng</th><th>KPCĐ</th><th>Tổng chi phí</th></tr></thead><tbody>
    ${cd.map(x => `<tr><td>${esc(x.dept || '(chưa ghi bộ phận)')}</td><td class="c">${esc(x.acct)}</td><td class="c">${x.n}</td><td class="n">${m0(x.gross)}</td><td class="n">${m0(x.bhDN)}</td><td class="n">${money(x.kpcd)}</td><td class="n"><b>${m0(x.total)}</b></td></tr>`).join('')}
    <tr class="tot"><td>Tổng cộng</td><td></td><td class="c">${tc.n}</td><td class="n">${m0(tc.gross)}</td><td class="n">${m0(tc.bhDN)}</td><td class="n">${money(tc.kpcd)}</td><td class="n">${m0(tc.total)}</td></tr></tbody></table></div></div>
  <div class="card"><h3>Danh sách chi lương tháng ${perLabel(per)}</h3>
    <p class="note">Số tài khoản và ngân hàng lấy từ ô "Ngân hàng / số tài khoản" trong hồ sơ nhân viên. Người nhiều dòng trong tháng (tách đoạn, bảng thưởng) được cộng thành 1 lần chi.</p>
    <h4>Chuyển khoản: ${tl.bank.length} người · ${m0(tl.totBank)} đ</h4>
    ${tl.bank.length ? `<div class="tw"><table><thead><tr><th>STT</th><th>Họ tên</th><th>Số tài khoản</th><th>Ngân hàng</th><th>Số tiền</th></tr></thead><tbody>${tl.bank.map(trow).join('')}</tbody></table></div>` : '<p class="note">Không có.</p>'}
    <h4>Tiền mặt (chưa có số tài khoản): ${tl.cash.length} người · ${m0(tl.totCash)} đ</h4>
    ${tl.cash.length ? `<div class="tw"><table><thead><tr><th>STT</th><th>Họ tên</th><th></th><th></th><th>Số tiền</th></tr></thead><tbody>${tl.cash.map(trow).join('')}</tbody></table></div>` : '<p class="note">Không có.</p>'}</div>`;
}

function openAcctSetup(){
  const c = co(), a = c.acct || {}, A = acctOf(c);
  const depts = [...new Set(c.employees.map(e => e.dept || ''))].sort();
  openModal(`<h2>Thiết lập tài khoản hạch toán lương</h2><form id="acf">
    <label class="f">Chế độ kế toán<select name="regime">${Object.entries(ACCT).map(([k, x]) => `<option value="${k}" ${(a.regime || 'tt99') === k ? 'selected' : ''}>${esc(x.t)}</option>`).join('')}</select></label>
    <h3 class="note" style="margin-top:12px">TK chi phí theo bộ phận (để trống = phần mềm tự chọn theo tên bộ phận)</h3>
    <div class="grid">${depts.map((d, i) => `<label class="f">${esc(d || '(chưa ghi bộ phận)')}<input name="dept${i}" data-dept="${esc(d)}" value="${esc(((a.depts || {})[d]) || '')}" placeholder="${esc(acctGuess(c, d))}"></label>`).join('')}</div>
    <h3 class="note" style="margin-top:12px">Tài khoản khác</h3><div class="grid">
    <label class="f">Trừ tạm ứng lương (Có)<input name="adv" value="${esc(a.adv || '')}" placeholder="${esc(ACCT[a.regime || 'tt99'].adv)}"></label>
    <label class="f">Đoàn phí công đoàn (Có)<input name="union" value="${esc(a.union || '')}" placeholder="${esc(ACCT[a.regime || 'tt99'].union)}"></label>
    <label class="f">Khấu trừ khác (Có)<input name="ded" value="${esc(a.ded || '')}" placeholder="${esc(ACCT[a.regime || 'tt99'].ded)}"></label></div>
    <p class="note">Nếu tạm ứng lương đã hạch toán thẳng Nợ ${A.pay} khi chi, ghi TK tạm ứng là ${A.pay} để không trừ hai lần (bút toán Nợ ${A.pay}/Có ${A.pay} sẽ tự bỏ qua).</p></form>
    <div class="bar" style="justify-content:flex-end"><button class="btn" onclick="closeModal()">Hủy</button><button class="btn pri" onclick="saveAcctSetup()">Lưu</button></div>`);
}
function saveAcctSetup(){
  const c = co(), f = $('#acf'), a = {regime: f.regime.value, depts:{}};
  f.querySelectorAll('input[data-dept]').forEach(i => { if(i.value.trim()) a.depts[i.dataset.dept] = i.value.trim(); });
  ['adv','union','ded'].forEach(k => { if(f[k].value.trim()) a[k] = f[k].value.trim(); });
  c.acct = a; closeModal(); render(); toast('Đã lưu thiết lập tài khoản');
}

function exportAcct(){
  if(!needX()) return; const c = co(), per = S.per, J = journal(c, per), cd = costByDept(c, per), tl = transferList(c, per);
  const head = [c.name.toUpperCase() + '  –  MST: ' + (c.mst || '')];
  const a1 = [head, ['BÚT TOÁN TIỀN LƯƠNG THÁNG ' + perLabel(per) + '  (' + J.A.t + ')'], [], ['STT','Diễn giải','TK Nợ','TK Có','Số tiền'], ...J.rows.map((r, i) => [i+1, r.t, r.d, r.cr, r.amt]), ['', 'Cộng phát sinh', '', '', J.debit],
    [], ['CHI PHÍ NHÂN CÔNG THEO BỘ PHẬN'], ['Bộ phận','TK chi phí','Số người','Lương, phụ cấp','BH DN đóng','KPCĐ','Tổng chi phí'], ...cd.map(x => [x.dept || '(chưa ghi)', x.acct, x.n, x.gross, x.bhDN, x.kpcd, x.total])];
  const ws1 = XLSX.utils.aoa_to_sheet(a1); ws1['!cols'] = [{wch:8},{wch:50},{wch:10},{wch:10},{wch:16},{wch:14},{wch:16}];
  numFmt(ws1, 4, 4 + J.rows.length, 4, 4); numFmt(ws1, 8 + J.rows.length, 8 + J.rows.length + cd.length, 3, 6);
  const nd = 'Luong thang ' + perLabel(per);
  const a2 = [head, ['DANH SÁCH CHUYỂN KHOẢN LƯƠNG THÁNG ' + perLabel(per)], [], ['STT','Họ và tên','Số tài khoản','Ngân hàng','Số tiền','Nội dung'], ...tl.bank.map((o, i) => [i+1, o.emp.name, o.acc, o.bank, o.amt, nd]), ['', 'TỔNG CỘNG', '', '', tl.totBank, '']];
  const ws2 = XLSX.utils.aoa_to_sheet(a2); ws2['!cols'] = [{wch:6},{wch:28},{wch:20},{wch:22},{wch:16},{wch:24}]; numFmt(ws2, 4, 4 + tl.bank.length, 4, 4);
  tl.bank.forEach((o, i) => { const ad = XLSX.utils.encode_cell({r:4+i, c:2}); if(ws2[ad]) ws2[ad].t = 's'; });   // giữ số 0 đầu số TK
  const a3 = [head, ['DANH SÁCH NHẬN LƯƠNG TIỀN MẶT THÁNG ' + perLabel(per)], [], ['STT','Họ và tên','Mã NV / CCCD','Số tiền','Ký nhận'], ...tl.cash.map((o, i) => [i+1, o.emp.name, o.emp.code || '', o.amt, '']), ['', 'TỔNG CỘNG', '', tl.totCash, '']];
  const ws3 = XLSX.utils.aoa_to_sheet(a3); ws3['!cols'] = [{wch:6},{wch:28},{wch:18},{wch:16},{wch:20}]; numFmt(ws3, 4, 4 + tl.cash.length, 3, 3);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws1, 'ButToan'); XLSX.utils.book_append_sheet(wb, ws2, 'ChuyenKhoan'); XLSX.utils.book_append_sheet(wb, ws3, 'TienMat');
  XLSX.writeFile(wb, `Hach_toan_luong_${per}_${slug(c.name)}.xlsx`);
}
