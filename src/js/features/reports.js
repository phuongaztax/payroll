/* features/reports.js
 * Tab Báo cáo: tổng hợp thuế theo kỳ, BH, dữ liệu quyết toán năm.
 * Phụ thuộc: engine/payroll-store, engine/period, ui/xlsx
 */
/* ================= TAB BÁO CÁO ================= */
function aggregate(c, pers){
  const map = {}, seen = {};
  pers.forEach(per => payrollLines(c, per).forEach(L => {
    const id = L.emp.id; const a = map[id] = map[id] || {emp:L.emp, months:0, gross:0, exempt:0, tnct:0, bhNLD:0, giamTru:0, charity:0, tax:0, net:0, maxDeps:0, methods:new Set(), bhDN:0, kpcd:0, flatTnct:0, progTnct:0};
    a.emp = L.emp; const k = L.k;
    if(!seen[id+'|'+per]){ seen[id+'|'+per] = 1; a.months++; }   // 1 tháng có thể có nhiều dòng (đổi HĐ giữa tháng, bảng thưởng riêng)
    ['gross','exempt','tnct','bhNLD','giamTru','charity','tax','net','bhDN','kpcd'].forEach(f=>a[f]+=k[f]||0);
    if(k.method==='prog'){ a.maxDeps = Math.max(a.maxDeps, k.deps||0); a.progTnct += k.tnct; } else a.flatTnct += k.tnct;
    a.methods.add(k.method);
  }));
  return Object.values(map);
}
/* Chỉ tiêu tờ khai 05/KK-TNCN (TT 80/2021) cho các kỳ pers – gộp mọi dòng (cả bảng thưởng) theo người.
 * [16] người có thu nhập; [17] cá nhân cư trú có HĐLĐ (KK05_HDLD, kể cả HĐLĐ làm nhiều nơi khấu trừ 10%); [18]-[20] người bị khấu trừ;
 * [21]-[23] TNCT; [26]-[28] TNCT của người bị khấu trừ trong kỳ; [29]-[31] thuế đã khấu trừ. [24],[25],[32] không theo dõi = 0 */
const KK05 = [
  ['16','Tổng số người lao động','Người'],['17','Trong đó: Cá nhân cư trú có hợp đồng lao động','Người'],
  ['18','Tổng số cá nhân đã khấu trừ thuế [18]=[19]+[20]','Người'],['19','Cá nhân cư trú','Người'],['20','Cá nhân không cư trú','Người'],
  ['21','Tổng thu nhập chịu thuế trả cho cá nhân [21]=[22]+[23]','VNĐ'],['22','Cá nhân cư trú','VNĐ'],['23','Cá nhân không cư trú','VNĐ'],
  ['24','Trong đó: TNCT từ tiền phí mua bảo hiểm nhân thọ, bảo hiểm không bắt buộc khác của DN bảo hiểm không thành lập tại Việt Nam','VNĐ'],
  ['25','Trong đó: TNCT được miễn theo quy định của Hợp đồng dầu khí','VNĐ'],
  ['26','Tổng TNCT trả cho cá nhân thuộc diện phải khấu trừ thuế [26]=[27]+[28]','VNĐ'],['27','Cá nhân cư trú','VNĐ'],['28','Cá nhân không cư trú','VNĐ'],
  ['29','Tổng số thuế TNCN đã khấu trừ [29]=[30]+[31]','VNĐ'],['30','Cá nhân cư trú','VNĐ'],['31','Cá nhân không cư trú','VNĐ'],
  ['32','Trong đó: Thuế đã khấu trừ trên tiền phí mua bảo hiểm nhân thọ, bảo hiểm không bắt buộc khác của DN bảo hiểm không thành lập tại Việt Nam','VNĐ']];
const KK05_HDLD = ['khongxdth','xdth','duoi3','nhieunoi'];
function kk05(c, pers){
  const P0 = {};
  pers.forEach(per => payrollLines(c, per).forEach(L => {
    const a = P0[L.emp.id] = P0[L.emp.id] || {gross:0, tnct:0, tax:0, nonres:false, hdld:false};
    a.gross += L.k.gross; a.tnct += L.k.tnct; a.tax += L.k.tax;
    if(L.k.method === 'nonres') a.nonres = true; if(KK05_HDLD.includes(L.emp.contract)) a.hdld = true;
  }));
  const v = {}; KK05.forEach(([k]) => v[k] = 0);
  Object.values(P0).forEach(a => {
    if(a.gross > 0 || a.tnct > 0) v['16']++;
    if(a.hdld && !a.nonres) v['17']++;
    const r = a.nonres ? 1 : 0;
    if(a.tax > 0){ v[r ? '20' : '19']++; v[r ? '28' : '27'] += a.tnct; v[r ? '31' : '30'] += a.tax; }
    v[r ? '23' : '22'] += a.tnct;
  });
  v['18'] = v['19'] + v['20']; v['21'] = v['22'] + v['23']; v['26'] = v['27'] + v['28']; v['29'] = v['30'] + v['31'];
  return v;
}
function vReports(v, c){
  const y = S.per.slice(0,4), q = Math.ceil(+S.per.slice(5)/3);
  S.rep = S.rep || {};
  const kind = S.rep.kind || 'quarter';
  let from, to;
  if(kind==='month'){ from = to = S.per; }
  else if(kind==='quarter'){ const m1 = (q-1)*3+1; from = `${y}-${String(m1).padStart(2,'0')}`; to = `${y}-${String(m1+2).padStart(2,'0')}`; }
  else { from = y+'-01'; to = y+'-12'; }
  const pers = periodsInRange(from, to);
  const done = pers.filter(p=>c.payrolls[p]);
  const ag = aggregate(c, pers);
  const grp = {prog:{n:0,tnct:0,tax:0,nTax:0}, flat:{n:0,tnct:0,tax:0,nTax:0}, nonres:{n:0,tnct:0,tax:0,nTax:0}, none:{n:0,tnct:0,tax:0,nTax:0}};
  pers.forEach(per => payrollLines(c, per).forEach(L => { const g = grp[L.k.method]; g.tnct += L.k.tnct; g.tax += L.k.tax; }));
  ag.forEach(a => a.methods.forEach(m => { grp[m].n++; }));
  ag.forEach(a => { let taxed = 0; pers.forEach(per => { const L = payrollLines(c, per).find(x=>x.emp.id===a.emp.id); if(L && L.k.tax>0) taxed = L.k.method; }); if(taxed) grp[taxed].nTax++; });
  const tg = Object.values(grp).reduce((s,g)=>({tnct:s.tnct+g.tnct, tax:s.tax+g.tax}),{tnct:0,tax:0});
  const totBH = ag.reduce((s,a)=>({n:s.n+a.bhNLD, d:s.d+a.bhDN, k:s.k+a.kpcd}),{n:0,d:0,k:0});
  v.innerHTML = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">Báo cáo – ${esc(c.name)}</h3>
    <select id="rk"><option value="month" ${kind==='month'?'selected':''}>Tháng ${perLabel(S.per)}</option><option value="quarter" ${kind==='quarter'?'selected':''}>Quý ${q}/${y}</option><option value="year" ${kind==='year'?'selected':''}>Năm ${y}</option></select>
    <button class="btn" onclick="exportTaxReport('${from}','${to}')">Xuất Excel tổng hợp thuế</button></div>
    <p class="note">Kỳ ${perLabel(from)} – ${perLabel(to)}: đã có bảng lương ${done.length}/${pers.length} tháng ${done.length? '('+done.map(perLabel).join(', ')+')':''}.</p>
    <h3>Tổng hợp thuế TNCN khấu trừ (số liệu tham khảo khi lập tờ khai 05/KK-TNCN)</h3>
    <div class="tw"><table><thead><tr><th>Nhóm</th><th>Số người</th><th>Số người bị khấu trừ</th><th>Tổng TN chịu thuế</th><th>Thuế đã khấu trừ</th></tr></thead><tbody>
    <tr><td>Cá nhân cư trú có HĐLĐ từ 3 tháng (lũy tiến)</td><td class="n">${grp.prog.n}</td><td class="n">${grp.prog.nTax}</td><td class="n">${m0(grp.prog.tnct)}</td><td class="n">${m0(grp.prog.tax)}</td></tr>
    <tr><td>Cá nhân cư trú không HĐ / HĐ dưới 3 tháng / CTV (10%)</td><td class="n">${grp.flat.n}</td><td class="n">${grp.flat.nTax}</td><td class="n">${m0(grp.flat.tnct)}</td><td class="n">${m0(grp.flat.tax)}</td></tr>
    <tr><td>Cá nhân không cư trú (20%)</td><td class="n">${grp.nonres.n}</td><td class="n">${grp.nonres.nTax}</td><td class="n">${m0(grp.nonres.tnct)}</td><td class="n">${m0(grp.nonres.tax)}</td></tr>
    <tr class="tot"><td>Tổng cộng</td><td class="n">${ag.length}</td><td></td><td class="n">${m0(tg.tnct)}</td><td class="n">${m0(tg.tax)}</td></tr></tbody></table></div>
    ${kind!=='year' ? kk05Table(kk05(c, pers), kind==='quarter' ? `Quý ${q}/${y}` : `Tháng ${perLabel(S.per)}`) : ''}
    <h3 style="margin-top:16px">Bảo hiểm bắt buộc & KPCĐ trong kỳ</h3>
    <div class="kpi"><div>NLĐ đóng<b>${m0(totBH.n)}</b></div><div>DN đóng<b>${m0(totBH.d)}</b></div><div>Tổng nộp BH<b>${m0(totBH.n+totBH.d)}</b></div><div>KPCĐ 2%<b>${m0(totBH.k)}</b></div></div>
    <h3 style="margin-top:6px">Chi tiết theo nhân viên</h3>
    <div class="tw"><table><thead><tr><th>Họ tên</th><th>CCCD/MST</th><th>Số tháng</th><th>Tổng thu nhập</th><th>Miễn thuế</th><th>TN chịu thuế</th><th>BH NLĐ</th><th>Giảm trừ GC</th><th>Thuế đã KT</th><th>Thực lĩnh</th></tr></thead><tbody>
    ${ag.map(a=>`<tr><td>${esc(a.emp.name)}</td><td>${esc(a.emp.mst||a.emp.code)}</td><td class="c">${a.months}</td><td class="n">${m0(a.gross)}</td><td class="n">${money(a.exempt)}</td><td class="n">${m0(a.tnct)}</td><td class="n">${money(a.bhNLD)}</td><td class="n">${money(a.giamTru)}</td><td class="n">${money(a.tax)}</td><td class="n">${m0(a.net)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><h3>Dữ liệu quyết toán thuế TNCN năm ${y}</h3>
    <p class="note">Xuất tổng hợp cả năm theo từng người (mã NV = số CCCD = MST) để đưa vào phần mềm Tổng hợp quyết toán TNCN hoặc lập phụ lục 05-1/BK-QTT-TNCN, 05-2/BK-QTT-TNCN. Người có HĐLĐ từ 3 tháng, làm đủ 12 tháng tại đơn vị được đánh dấu có thể ủy quyền quyết toán.</p>
    ${qttMissingNote(c, y)}
    <div class="bar"><button class="btn pri" onclick="exportQTT('${y}')">Xuất Excel dữ liệu quyết toán ${y}</button><button class="btn" onclick="printTaxCert('all')" title="Mỗi người bị khấu trừ thuế trong năm một trang">In chứng từ khấu trừ thuế ${y} (mọi người bị khấu trừ)</button></div></div>`;
  $('#rk').onchange = e => { S.rep.kind = e.target.value; render(); };
}
function kk05Table(v, ky){
  return `<h3 style="margin-top:16px">Tờ khai 05/KK-TNCN – ${ky}</h3>
    <p class="note">Chỉ tiêu tính từ bảng lương các tháng trong kỳ (gồm cả bảng thưởng), gộp theo từng người. [26] = TNCT của người có bị khấu trừ thuế trong kỳ. [17] đếm cá nhân cư trú ký HĐLĐ (kể cả HĐLĐ làm nhiều nơi), không gồm thử việc, cộng tác viên, HĐ dịch vụ. Các chỉ tiêu bảo hiểm nhân thọ nước ngoài, hợp đồng dầu khí phần mềm không theo dõi (= 0).</p>
    <div class="tw"><table class="kk"><thead><tr><th>Chỉ tiêu</th><th>Mã</th><th>Đơn vị</th><th>Số người / số tiền</th></tr></thead><tbody>
    ${KK05.map(([k, t, u]) => `<tr class="${['16','18','21','26','29'].includes(k)?'kkb':''}"><td>${esc(t)}</td><td class="c">[${k}]</td><td class="c">${u}</td><td class="n">${m0(v[k])}</td></tr>`).join('')}</tbody></table></div>`;
}
/* Cảnh báo (không chặn) người có thu nhập trong năm chưa khai MST/CCCD – cần cho quyết toán */
function qttMissingNote(c, y){
  const ids = aggregate(c, periodsInRange(y+'-01', y+'-12')).map(a => a.emp.id);
  const miss = c.employees.filter(e => ids.includes(e.id) && !String(e.mst||'').trim() && String(e.code||'').replace(/\D/g,'').length < 9);
  return miss.length ? `<p class="warnbox">⚠ ${miss.length}/${ids.length} người có thu nhập năm ${y} chưa khai MST / số CCCD: ${miss.slice(0,10).map(e => esc(e.name)).join(', ')}${miss.length>10?'…':''}. Vẫn xuất được dữ liệu; nên khai báo ở tab <a href="#" onclick="S.tab='emps';render();return false">Nhân viên</a> trước khi nộp quyết toán.</p>` : '';
}
function exportTaxReport(from, to){
  if(!needX()) return; const c = co(); const pers = periodsInRange(from, to);
  const head = ['Kỳ','STT','Họ và tên','CCCD/MST','Loại HĐ','Phương pháp','Tổng thu nhập','Miễn thuế','TN chịu thuế','BH NLĐ','Giảm trừ GC','TN tính thuế','Thuế TNCN','Thực lĩnh'];
  const rows = []; pers.forEach(per => payrollLines(c, per).forEach((L,i) => { const k=L.k; rows.push([perLabel(per), i+1, L.emp.name, L.emp.mst||L.emp.code, CONTRACTS[L.emp.contract].t, TAXM[k.method], k.gross, k.exempt, k.tnct, k.bhNLD, k.giamTru, k.tntt, k.tax, k.net]); }));
  const ws = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()],[`TỔNG HỢP THU NHẬP VÀ THUẾ TNCN KHẤU TRỪ TỪ ${perLabel(from)} ĐẾN ${perLabel(to)}`],[], head, ...rows]);
  ws['!cols'] = head.map((h,i)=>({wch:i===2?24:i===4||i===5?24:14})); numFmt(ws, 4, 4+rows.length, 6, head.length-1);
  // Sheet 05/KK: chỉ tiêu tờ khai + chi tiết theo người trong kỳ (TNCT, thuế, TNCT thuộc diện khấu trừ)
  const v = kk05(c, pers), ag = aggregate(c, pers);
  const kkRows = KK05.map(([k, t, u]) => [t, '['+k+']', u, v[k]]);
  const det = ag.map((a, i) => [i+1, a.emp.name, a.emp.mst||a.emp.code||'', a.months, a.gross, a.tnct, a.tax, a.tax > 0 ? a.tnct : 0]);
  const ws2 = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()+'  –  MST: '+(c.mst||'')], [`CHỈ TIÊU TỜ KHAI 05/KK-TNCN TỪ ${perLabel(from)} ĐẾN ${perLabel(to)}`], [],
    ['Chỉ tiêu','Mã','Đơn vị','Số người / số tiền'], ...kkRows, [], ['CHI TIẾT THEO NGƯỜI'], ['STT','Họ và tên','MST / CCCD','Số tháng','Tổng thu nhập','TN chịu thuế','Thuế đã khấu trừ','TNCT thuộc diện khấu trừ'], ...det]);
  ws2['!cols'] = [{wch:60},{wch:24},{wch:16},{wch:18},{wch:16},{wch:16},{wch:16},{wch:18}];
  numFmt(ws2, 4, 4+kkRows.length, 3, 3); numFmt(ws2, 7+kkRows.length, 7+kkRows.length+det.length, 4, 7);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws2, '05KK'); XLSX.utils.book_append_sheet(wb, ws, 'ThueTNCN'); XLSX.writeFile(wb, `Tong_hop_TNCN_${from}_${to}_${slug(c.name)}.xlsx`);
}
function exportQTT(y){
  if(!needX()) return; const c = co(); const ag = aggregate(c, periodsInRange(y+'-01', y+'-12'));
  const prog = ag.filter(a=>a.methods.has('prog')), other = ag.filter(a=>!a.methods.has('prog'));
  const h1 = ['STT','Họ và tên','MST / Số CCCD','Số tháng có thu nhập','Ủy quyền quyết toán','Tổng TN chịu thuế','Trong đó: TN miễn thuế (TC, làm đêm...)','Số NPT','Tổng giảm trừ gia cảnh','Từ thiện, nhân đạo','BH bắt buộc','Tổng TN tính thuế','Số thuế đã khấu trừ','Làm nhiều nơi'];
  const r1 = prog.map((a,i)=>[i+1, a.emp.name, a.emp.mst||a.emp.code, a.months, a.months>=12?'Có thể ủy quyền':'Không đủ điều kiện', a.tnct, a.exempt, a.maxDeps, a.giamTru, a.charity, a.bhNLD, Math.max(0, a.tnct-a.giamTru-a.charity-a.bhNLD), a.tax, a.emp.multiPlace?'Có':'']);
  const h2 = ['STT','Họ và tên','MST / Số CCCD','Loại','Số tháng','Tổng TN chịu thuế','Số thuế đã khấu trừ'];
  const r2 = other.map((a,i)=>[i+1, a.emp.name, a.emp.mst||a.emp.code, [...a.methods].map(m=>TAXM[m]).join(', '), a.months, a.tnct, a.tax]);
  const ws1 = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()+'  –  MST: '+(c.mst||'')],['DỮ LIỆU QUYẾT TOÁN THUẾ TNCN NĂM '+y+' – CÁ NHÂN CƯ TRÚ TÍNH THUẾ LŨY TIẾN (05-1/BK-QTT-TNCN)'],[], h1, ...r1]);
  ws1['!cols'] = h1.map((h,i)=>({wch:i===1?24:16})); numFmt(ws1, 4, 4+r1.length, 5, 12);
  const ws2 = XLSX.utils.aoa_to_sheet([[c.name.toUpperCase()],['DỮ LIỆU QUYẾT TOÁN NĂM '+y+' – CÁ NHÂN KHẤU TRỪ 10% / KHÔNG CƯ TRÚ (05-2/BK-QTT-TNCN)'],[], h2, ...r2]);
  ws2['!cols'] = h2.map((h,i)=>({wch:i===1||i===3?24:16})); numFmt(ws2, 4, 4+r2.length, 5, 6);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws1, '05-1 Luy tien'); XLSX.utils.book_append_sheet(wb, ws2, '05-2 Khau tru 10%');
  XLSX.writeFile(wb, `Du_lieu_QTT_TNCN_${y}_${slug(c.name)}.xlsx`);
}
