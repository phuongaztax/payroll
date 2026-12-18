/* features/taxcert.js
 * Chứng từ khấu trừ thuế TNCN (bản in tham khảo) cho từng người theo năm: thời điểm trả thu nhập, tổng TNCT, TNTT, thuế đã khấu trừ.
 * Số liệu lấy từ bảng lương các kỳ (gộp cả bảng thưởng, các dòng tách giữa tháng) – cùng nguồn với Thu nhập NV và Quyết toán.
 * Chứng từ chính thức lập điện tử trên phần mềm chứng từ / HĐĐT của DN theo quy định; bản này dùng để đối chiếu và lập nhanh.
 * Phụ thuộc: features/income (incYear, incSum), engine/period, core/constants (CONTRACTS)
 */
function taxCertData(c, empId, y){
  const months = incYear(c, empId, y).filter(x => x.lines.length);
  if(!months.length) return null;
  const lines = months.flatMap(x => x.lines), t = incSum(lines), L = lines[lines.length - 1];
  const nonres = lines.some(x => x.k.method === 'nonres');
  return {emp:L.emp, from:months[0].m, to:months[months.length - 1].m, y, gross:t.gross, tnct:t.tnct, tntt:t.tntt, tax:t.tax, nonres,
    kinds:[...new Set(lines.map(x => (CONTRACTS[x.emp.contract] || {}).t || ''))].filter(Boolean)};
}
function ctktHTML(c, d){
  const e = c.employees.find(x => x.id === d.emp.id) || d.emp;
  const f = (n, l, v) => `<tr><td class="kk-n">${n}</td><td>${l}</td><td><b>${v}</b></td></tr>`;
  const mm = m => String(m).padStart(2, '0');
  return `<div class="ctkt"><div class="ctkt-h"><div>${esc(c.name)}<br>MST: ${esc(c.mst || '')}</div><div class="c">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br><u>Độc lập – Tự do – Hạnh phúc</u></div></div>
    <h3>CHỨNG TỪ KHẤU TRỪ THUẾ THU NHẬP CÁ NHÂN</h3><p class="c mu">Ký hiệu: ………… &nbsp; Số: …………</p>
    <table class="ctkt-t"><tr><td colspan="3"><b>I. THÔNG TIN TỔ CHỨC TRẢ THU NHẬP</b></td></tr>
    ${f('1', 'Tên tổ chức trả thu nhập', esc(c.name))}${f('2', 'Mã số thuế', esc(c.mst || ''))}${f('3', 'Địa chỉ', esc(c.address || ''))}
    <tr><td colspan="3"><b>II. THÔNG TIN NGƯỜI NỘP THUẾ</b></td></tr>
    ${f('4', 'Họ và tên', esc(e.name))}${f('5', 'Mã số thuế / Số định danh cá nhân', esc(e.mst || e.code || ''))}
    ${f('6', 'Cá nhân cư trú / không cư trú', d.nonres ? 'Cá nhân không cư trú' : 'Cá nhân cư trú')}${f('7', 'Loại hợp đồng', esc(d.kinds.join('; ')))}
    <tr><td colspan="3"><b>III. THÔNG TIN THUẾ THU NHẬP CÁ NHÂN KHẤU TRỪ</b></td></tr>
    ${f('8', 'Khoản thu nhập', 'Tiền lương, tiền công')}${f('9', 'Thời điểm trả thu nhập', `Từ tháng ${mm(d.from)} đến tháng ${mm(d.to)} năm ${d.y}`)}
    ${f('10', 'Tổng thu nhập chịu thuế phải khấu trừ', m0(d.tnct) + ' đ')}${f('11', 'Tổng thu nhập tính thuế', m0(d.tntt) + ' đ')}${f('12', 'Số thuế thu nhập cá nhân đã khấu trừ', m0(d.tax) + ' đ')}</table>
    <div class="ctkt-s"><div></div><div class="c">Ngày …… tháng …… năm ……<br><b>ĐẠI DIỆN TỔ CHỨC TRẢ THU NHẬP</b><br><i>(Ký, ghi rõ họ tên, đóng dấu)</i></div></div>
    <p class="mu" style="font-size:11px">Bản in tham khảo từ Phần mềm tổng hợp lương. Chứng từ chính thức lập theo mẫu và hình thức điện tử quy định hiện hành.</p></div>`;
}
/* empId: 1 người; 'all': mọi người bị khấu trừ thuế trong năm */
function printTaxCert(empId){
  const c = co(), y = S.per.slice(0, 4);
  const ids = empId === 'all' ? incEmpList(c, y).list.map(e => e.id) : [empId || S.incEmp];
  const ds = ids.map(id => taxCertData(c, id, y)).filter(d => d && (empId !== 'all' || d.tax > 0));
  if(!ds.length){ alert(empId === 'all' ? 'Năm ' + y + ' chưa có người nào bị khấu trừ thuế.' : 'Nhân viên này không có thu nhập năm ' + y + '.'); return; }
  $('#printArea').innerHTML = ds.map(d => ctktHTML(c, d)).join('');
  try{ window.print(); }catch(e){ alert('Trình duyệt không cho in trực tiếp.'); }
}
