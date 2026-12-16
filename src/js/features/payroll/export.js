/* features/payroll/export.js
 * Xuất Excel bảng lương + sheet bảo hiểm.
 * Phụ thuộc: ui/xlsx, engine/payroll-store
 */
/* ================= XUẤT EXCEL BẢNG LƯƠNG ================= */
function exportPayroll(){
  if(!needX()) return; const c = co(); const lines = payrollLines(c, S.per); if(!lines.length){ alert('Không có dữ liệu'); return; }
  const fixed = c.items.filter(i=>i.kind!=='ded' && i.fixed), varA = c.items.filter(i=>!i.fixed && i.kind!=='ded'), varD = c.items.filter(i=>i.kind==='ded');
  const head = ['STT','Mã NV/CCCD','Họ và tên','Chức vụ','Loại HĐ','Công TT','Phép/Lễ','Lương chính', ...fixed.map(i=>i.name), ...varA.map(i=>i.name), 'Tăng ca + làm đêm','KPI','Hoa hồng','Tổng thu nhập',
    'Lương đóng BH','BHXH (8%)','BHYT (1,5%)','BHTN (1%)','Cộng BH NLĐ','Đoàn phí','Thu nhập miễn thuế','Thu nhập chịu thuế','Số NPT','Giảm trừ gia cảnh','Thu nhập tính thuế','Thuế TNCN','Tạm ứng', ...varD.map(i=>i.name),'Thực lĩnh','Ký nhận'];
  const rows = lines.map((L,i) => { const e=L.emp, k=L.k; return [i+1, e.code, e.name, e.position, CONTRACTS[e.contract].t, k.days, k.leave, k.main, ...fixed.map(x=>k.items[x.id]||0), ...varA.map(x=>k.items[x.id]||0), k.otTotal, k.kpi, k.comm, k.gross,
    k.bhBase, k.nBHXH, k.nBHYT, k.nBHTN, k.bhNLD, k.union, k.exempt, k.tnct, k.method==='prog'?k.deps:'', k.giamTru, k.tntt, k.tax, k.advance, ...varD.map(x=>k.items[x.id]||0), k.net, '']; });
  const tot = head.map((h,ci) => ci<7 ? (ci===2?'TỔNG CỘNG':'') : (h==='Ký nhận'||h==='Số NPT' ? '' : rows.reduce((s,r)=>s+(+r[ci]||0),0)));
  const aoa = [[c.name.toUpperCase()],['MST: '+(c.mst||'')+'   Địa chỉ: '+(c.address||'')],[],['BẢNG THANH TOÁN TIỀN LƯƠNG THÁNG '+perLabel(S.per)],[], head, ...rows, tot, [],
    ['','','Người lập biểu','','','','','Kế toán trưởng','','','','','Giám đốc'],['','','(Ký, họ tên)','','','','','(Ký, họ tên)','','','','','(Ký, họ tên, đóng dấu)']];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [{s:{r:3,c:0}, e:{r:3,c:head.length-1}}];
  ws['!cols'] = head.map((h,i)=>({wch: i===2?24 : i===4?26 : i<2?6:14})); ws['!cols'][1] = {wch:15};
  numFmt(ws, 6, 6+rows.length, 5, head.length-1);
  const bh = bhSheet(c, lines), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'BangLuong'); XLSX.utils.book_append_sheet(wb, bh, 'BaoHiem');
  XLSX.writeFile(wb, `Bang_luong_${S.per}_${slug(c.name)}.xlsx`);
}
function bhSheet(c, lines){
  const s = S.settings;
  const head = ['STT','Họ và tên','Mã NV/CCCD','Lương đóng BH',`BHXH NLĐ ${s.nld.bhxh}%`,`BHYT NLĐ ${s.nld.bhyt}%`,`BHTN NLĐ ${s.nld.bhtn}%`,'Cộng NLĐ',`BHXH DN ${s.dn.bhxh+s.dn.om+(+c.tnld||0)}%`,`BHYT DN ${s.dn.bhyt}%`,`BHTN DN ${s.dn.bhtn}%`,'Cộng DN',`KPCĐ ${s.dn.kpcd}%`,'Tổng phải nộp BH'];
  const L2 = lines.filter(L=>L.k.bhBase>0);
  const rows = L2.map((L,i)=>{ const k=L.k; return [i+1, L.emp.name, L.emp.code, k.bhBase, k.nBHXH, k.nBHYT, k.nBHTN, k.bhNLD, k.dBHXH, k.dBHYT, k.dBHTN, k.bhDN, k.kpcd, k.bhNLD+k.bhDN]; });
  const tot = head.map((h,ci)=> ci<3 ? (ci===1?'TỔNG CỘNG':'') : rows.reduce((a,r)=>a+r[ci],0));
  const ws = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()],['BẢNG TỔNG HỢP BẢO HIỂM BẮT BUỘC & KPCĐ THÁNG '+perLabel(S.per)],[], head, ...rows, tot]);
  ws['!cols'] = head.map((h,i)=>({wch:i===1?24:15})); numFmt(ws, 4, 4+rows.length, 3, head.length-1);
  return ws;
}
