/* features/payroll/compare.js
 * Nút "So với tháng trước" trên Bảng lương: rà biến động trước khi chốt (vào mới, nghỉ, thực lĩnh đổi ≥ ngưỡng %, BH, thuế).
 * Phụ thuộc: engine/compare (perDiff), engine/period, ui/shell (openModal)
 */
function cmpHTML(c, per, base, tol){
  const d = perDiff(c, per, base, tol), st = {new:'<span class="tag ok">Mới</span>', left:'<span class="tag red">Không còn</span>', chg:'<span class="tag w">Thay đổi</span>', same:''};
  const show = d.rows.filter(r => r.st !== 'same');
  const dv = (a, b) => { const x = (b||0) - (a||0); return x ? `<span class="${x > 0 ? 'up' : 'dn'}">${x > 0 ? '+' : ''}${m0(x)}</span>` : '–'; };
  return `<h2>So sánh bảng lương ${perLabel(d.per)} với ${perLabel(d.base)}</h2>
    <div class="bar"><label class="ck">So với kỳ <input id="cmpBase" type="month" value="${d.base}"></label>
    <label class="ck">Ngưỡng thay đổi thực lĩnh <input id="cmpTol" type="number" min="1" max="100" value="${tol == null ? 20 : tol}" style="width:64px"> %</label></div>
    ${!c.payrolls[d.base] ? `<p class="warnbox">Chưa có bảng lương tháng ${perLabel(d.base)} để so sánh.</p>` : ''}
    <div class="tw"><table><thead><tr><th></th><th>${perLabel(d.base)}</th><th>${perLabel(d.per)}</th><th>Chênh lệch</th></tr></thead><tbody>
    <tr><td>Số người</td><td class="n">${d.ta.n}</td><td class="n">${d.tb.n}</td><td class="n">${dv(d.ta.n, d.tb.n)}</td></tr>
    <tr><td>Tổng thu nhập</td><td class="n">${m0(d.ta.gross)}</td><td class="n">${m0(d.tb.gross)}</td><td class="n">${dv(d.ta.gross, d.tb.gross)}</td></tr>
    <tr><td>BH người lao động</td><td class="n">${m0(d.ta.bhNLD)}</td><td class="n">${m0(d.tb.bhNLD)}</td><td class="n">${dv(d.ta.bhNLD, d.tb.bhNLD)}</td></tr>
    <tr><td>BH doanh nghiệp</td><td class="n">${m0(d.ta.bhDN)}</td><td class="n">${m0(d.tb.bhDN)}</td><td class="n">${dv(d.ta.bhDN, d.tb.bhDN)}</td></tr>
    <tr><td>Thuế TNCN</td><td class="n">${m0(d.ta.tax)}</td><td class="n">${m0(d.tb.tax)}</td><td class="n">${dv(d.ta.tax, d.tb.tax)}</td></tr>
    <tr class="tot"><td>Thực lĩnh</td><td class="n">${m0(d.ta.net)}</td><td class="n">${m0(d.tb.net)}</td><td class="n">${dv(d.ta.net, d.tb.net)}</td></tr></tbody></table></div>
    <h3>${show.length ? `Cần xem: ${d.cnt.new} người mới · ${d.cnt.left} người không còn · ${d.cnt.chg} người thay đổi` : 'Không có biến động đáng chú ý'}</h3>
    ${show.length ? `<div class="tw" style="max-height:46vh"><table><thead><tr><th>Họ tên</th><th></th><th>Thực lĩnh ${perLabel(d.base)}</th><th>Thực lĩnh ${perLabel(d.per)}</th><th>Chênh lệch</th><th>Lý do / ghi chú</th></tr></thead><tbody>
    ${show.map(r => `<tr><td>${esc(r.emp.name)}</td><td>${st[r.st]}</td><td class="n">${r.a ? m0(r.a.net) : '–'}</td><td class="n">${r.b ? m0(r.b.net) : '–'}</td><td class="n">${dv(r.a && r.a.net, r.b && r.b.net)}</td><td>${esc(r.why.join('; '))}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <div class="bar" style="justify-content:flex-end"><button class="btn" onclick="closeModal()">Đóng</button></div>`;
}
function openCompare(base, tol){
  const c = co(); openModal(cmpHTML(c, S.per, base, tol));
  const re = () => openCompare($('#cmpBase').value || null, +$('#cmpTol').value || 20);
  $('#cmpBase').addEventListener('change', re); $('#cmpTol').addEventListener('change', re);
}
