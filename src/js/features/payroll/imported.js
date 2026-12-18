/* features/payroll/imported.js
 * Tab Bảng lương – kỳ NHẬP TỪ FILE DN (pr.src==='import'): bảng chỉ đọc, giữ đúng số DN,
 * cột khoản thu nhập theo file, cột lệch so với luật (thuế, thực lĩnh) kèm nguyên nhân.
 * Tách bảng Lương / Thưởng: chọn cột thu nhập sang Bảng thưởng (pr.split, mẫu công ty c.boardSplit), xem theo S.board = all | salary | bonus.
 * Phụ thuộc: engine/payroll-store (payrollLines, sumLines), engine/boards, ui/shell; dữ liệu do features/import/to-payroll.js tạo
 */
function vPayrollImported(v, c, pr){
  const split = (pr.split||[]).length > 0, bd = split ? (S.board || 'all') : 'all';
  const all = payrollLines(c, S.per);
  const lines = bd === 'all' ? all : all.filter(L => boardOf(L) === bd);
  const tot = sumLines(lines);
  const labels = [];
  lines.forEach(L => (L.k.inc||[]).forEach(([lb]) => { if(!labels.includes(lb)) labels.push(lb); }));
  const incOf = (L, lb) => { const x = (L.k.inc||[]).find(y=>y[0]===lb); return x ? x[1] : 0; };
  const lawTax = lines.reduce((a,L)=>a+((L.k.law||{}).tax||0),0);
  const W = L => L.k.whole || L.k;   // dòng lương đã tách: số cả tháng để so với luật
  const nDiff = lines.filter(L=>L.k.diffs && Object.keys(L.k.diffs).length).length;
  const dCell = (dn, law) => { const d = dn - (law||0); return Math.abs(d) > 1000 ? `<td class="n" style="background:#fee2e2;color:#991b1b" title="DN ${m0(dn)} • luật ${m0(law)}">${m0(d)}</td>` : '<td class="n" style="color:#aaa">0</td>'; };
  const missing = empsMissingId(c, lines.map(L=>L.emp.id));
  let h = `<div class="kpi">
    <div>Số ${bd==='all' && split ? 'dòng' : 'người'}<b>${lines.length}</b></div><div>Tổng thu nhập<b>${m0(tot.gross)}</b></div><div>BH NLĐ đóng<b>${m0(tot.bhNLD)}</b></div>
    <div>Thuế TNCN (DN)<b>${m0(tot.tax)}</b></div><div>Thuế theo luật<b style="${Math.abs(lawTax-tot.tax)>1000?'color:#b91c1c':''}">${m0(lawTax)}</b></div><div>Thực lĩnh<b>${m0(tot.net)}</b></div></div>
  <div class="card"><div class="bar"><h3 style="margin:0;flex:1">Bảng lương tháng ${perLabel(S.per)} <span class="tag w">Đã chốt</span> <span class="tag">Nhập từ file DN</span></h3>
    <button class="btn" onclick="openBoardSplit()" title="Chọn các khoản thu nhập chuyển sang Bảng thưởng">Tách bảng Lương / Thưởng…</button>
    <button class="btn" onclick="openCompare()" title="Rà biến động so với tháng trước">So với tháng trước</button><button class="btn" onclick="exportPayroll()">Xuất Excel</button><button class="btn red" onclick="deletePayroll()">Xóa kỳ</button></div>
    ${split ? `<div class="bar seg">${[['all','Cả tháng'],['salary',BOARDS.salary],['bonus',BOARDS.bonus]].map(([k,t]) => `<button class="btn ${bd===k?'pri':''}" onclick="S.board='${k}';render()">${t}</button>`).join('')}
      <span class="note">Bảng thưởng gồm: <b>${pr.split.map(esc).join(', ')}</b> · thuế thưởng = thuế DN cả tháng − thuế tính riêng phần lương</span></div>` : ''}
    <p class="note">Số liệu giữ nguyên như file ${pr.file?'<b>'+esc(pr.file)+'</b>':'của doanh nghiệp'}. Muốn sửa: sửa file rồi nhập lại (tab Nhập &amp; kiểm tra mẫu DN). Cột <b>Lệch</b> = số DN − số tính theo luật hiện hành (đỏ khi lệch quá 1.000 đ); rê chuột vào ô ghi chú để xem nguyên nhân. ${nDiff?`<b>${nDiff}</b> người có chênh lệch.`:''}</p>
    ${missing.length?`<p class="note" style="color:#b91c1c">⚠ ${missing.length} nhân viên chưa khai báo MST / số CCCD (${missing.slice(0,8).map(e=>esc(e.name)).join(', ')}${missing.length>8?'…':''}). Cần khai báo trước khi lập tờ khai và quyết toán. <a href="#" onclick="S.tab='emps';render();return false">Mở danh sách nhân viên</a></p>`:''}
    <div class="tw"><table><thead><tr><th class="sticky">Họ tên</th><th>Loại HĐ</th><th>Công</th>
      ${labels.map(lb=>`<th>${esc(lb)}</th>`).join('')}<th>Tăng ca</th><th class="grp">Tổng thu nhập</th><th class="grp">TN chịu thuế</th><th class="grp">Lương đóng BH</th>
      <th class="grp">BH NLĐ</th><th class="grp">Giảm trừ GC</th><th class="grp">TN tính thuế</th><th class="grp">Thuế TNCN</th><th class="grp">Thực lĩnh</th>
      <th class="grp">DN đóng BH</th><th>Lệch thuế</th><th>Lệch thực lĩnh</th><th style="min-width:220px">Ghi chú</th></tr></thead><tbody>`;
  lines.forEach(L => {
    const e = L.emp, k = L.k, law = k.law || {};
    const why = (k.reasons||[]).join(' • ');
    const bonus = L.board === 'bonus';
    h += `<tr${bonus?' class="bonus"':''}><td class="sticky"><b>${esc(e.name)}</b>${bonus?' <span class="tag">Thưởng</span>':''}${e.position?`<br><small style="color:#888">${esc(e.position)}</small>`:''}</td>
      <td title="${esc((CONTRACTS[e.contract]||{}).t||'')}"><span class="tag">${esc(TAXM[k.method]||k.method)}</span></td><td class="n">${money(k.paid)}</td>
      ${labels.map(lb=>`<td class="n">${m0(incOf(L, lb))}</td>`).join('')}<td class="n">${m0(k.otTotal)}</td>
      <td class="n"><b>${m0(k.gross)}</b></td><td class="n">${m0(k.tnct)}</td><td class="n">${m0(k.bhBase)}</td><td class="n">${m0(k.bhNLD)}</td><td class="n">${m0(k.giamTru)}</td>
      <td class="n">${m0(k.tntt)}</td><td class="n"><b>${m0(k.tax)}</b></td><td class="n"><b>${m0(k.net)}</b></td><td class="n">${m0(k.bhDN+k.kpcd)}</td>
      ${k.law ? dCell(W(L).tax, law.tax) + dCell(W(L).net, law.net) : '<td></td><td></td>'}
      <td style="white-space:normal;font-size:12px;max-width:340px" title="${esc(why)}">${esc(why.length>120?why.slice(0,120)+'…':why)}</td></tr>`;
  });
  h += `<tr class="tot"><td class="sticky">Cộng</td><td></td><td></td>${labels.map(lb=>`<td class="n">${m0(lines.reduce((a,L)=>a+incOf(L, lb),0))}</td>`).join('')}
    <td class="n">${m0(tot.otTotal)}</td><td class="n">${m0(tot.gross)}</td><td class="n">${m0(tot.tnct)}</td><td class="n">${m0(tot.bhBase)}</td><td class="n">${m0(tot.bhNLD)}</td><td class="n">${m0(tot.giamTru)}</td>
    <td class="n">${m0(tot.tntt)}</td><td class="n">${m0(tot.tax)}</td><td class="n">${m0(tot.net)}</td><td class="n">${m0(tot.bhDN+tot.kpcd)}</td>
    <td class="n">${m0(lines.filter(L=>L.k.law).reduce((a,L)=>a+W(L).tax-L.k.law.tax,0))}</td><td class="n">${m0(lines.filter(L=>L.k.law).reduce((a,L)=>a+W(L).net-L.k.law.net,0))}</td><td></td></tr></tbody></table></div></div>`;
  v.innerHTML = h;
}

/* Hộp chọn cột sang Bảng thưởng – áp cho kỳ này hoặc mọi kỳ nhập file, lưu làm mẫu cho lần nhập sau */
function openBoardSplit(){
  const c = co(), pr = c.payrolls[S.per]; if(!pr) return;
  const imp = Object.keys(c.payrolls).sort().filter(p => c.payrolls[p].src === 'import');
  const sum = {};
  imp.forEach(p => (c.payrolls[p].snap||[]).forEach(L => (L.k.inc||[]).forEach(([lb, a]) => sum[lb] = (sum[lb]||0) + a)));
  const cur = (pr.split||[]).length ? pr.split : (c.boardSplit||[]);
  const labels = Object.keys(sum);
  if(!labels.length){ alert('Kỳ nhập này không có cột khoản thu nhập riêng để tách.'); return; }
  openModal(`<h2>Tách bảng Lương / Thưởng</h2>
    <p class="note">Tick các khoản chuyển sang <b>Bảng thưởng</b>. Số gốc của DN giữ nguyên: bảng lương + bảng thưởng luôn cộng đúng bằng số DN cả tháng.
    Thuế bảng lương = thuế tính riêng trên phần lương; thuế bảng thưởng = thuế DN cả tháng − thuế bảng lương (thưởng chịu phần lũy tiến tăng thêm). Bỏ tick hết = gộp lại một bảng.</p>
    <form id="bsf"><div class="tw"><table><thead><tr><th>Sang Bảng thưởng</th><th>Khoản thu nhập (cột trong file)</th><th>Tổng ${imp.length} kỳ nhập</th></tr></thead><tbody>
    ${labels.map((lb, i) => `<tr><td class="c"><input type="checkbox" name="b${i}" style="width:auto" ${cur.includes(lb)?'checked':''}></td><td>${esc(lb)}</td><td class="n">${m0(sum[lb])}</td></tr>`).join('')}</tbody></table></div>
    <div class="bar" style="margin-top:10px"><label class="ck"><input type="radio" name="sc" value="all" checked style="width:auto"> Áp dụng cho cả ${imp.length} kỳ nhập từ file</label>
      <label class="ck"><input type="radio" name="sc" value="one" style="width:auto"> Chỉ kỳ ${perLabel(S.per)}</label>
      <label class="ck"><input type="checkbox" name="tpl" checked style="width:auto"> Lưu làm mẫu cho các lần nhập sau</label></div>
    <div class="bar" style="margin-top:12px"><button type="submit" class="btn pri">Áp dụng</button><button type="button" class="btn" onclick="closeModal()">Hủy</button></div></form>`);
  const f = $('#bsf');
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const pick = labels.filter((lb, i) => f.elements['b'+i].checked);
    const pers = f.elements.sc.value === 'one' ? [S.per] : imp;
    boardApply(c, pers, pick, f.elements.tpl.checked);
    S.board = pick.length ? 'all' : undefined; closeModal(); render();
    toast(pick.length ? `Đã tách bảng thưởng (${pick.length} khoản) cho ${pers.length} kỳ` : `Đã gộp lại một bảng cho ${pers.length} kỳ`);
  });
}
function boardApply(c, pers, labels, asTemplate){
  pers.forEach(p => { const pr = c.payrolls[p]; if(!pr || pr.src !== 'import') return; if(labels.length) pr.split = labels.slice(); else delete pr.split; });
  if(asTemplate) c.boardSplit = labels.slice();
}
