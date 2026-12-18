/* features/payroll/view.js
 * Tab Bảng lương: hiển thị, ô nhập, cập nhật dòng khi gõ.
 * Phụ thuộc: engine/*, ui/shell
 */
/* ================= TAB BẢNG LƯƠNG ================= */
function vPayroll(v, c){
  const pr = c.payrolls[S.per];
  if(!pr){
    const prev = prevPer(S.per);
    v.innerHTML = `<div class="card"><h3>Bảng lương tháng ${perLabel(S.per)} – ${esc(c.name)}</h3>
      <p class="note">Chưa lập bảng lương kỳ này.</p>
      <div class="bar"><button class="btn pri" onclick="createPayroll(false)">+ Lập bảng lương mới</button>
      ${c.payrolls[prev] ? `<button class="btn" onclick="createPayroll(true)">Lập và chép số liệu từ tháng ${perLabel(prev)}</button>`:''}</div></div>`;
    return;
  }
  if(pr.src==='import') return vPayrollImported(v, c, pr);
  getPayroll(c, S.per);
  const locked = pr.locked;
  const lines = payrollLines(c, S.per);
  const fixedItems = c.items.filter(i=>i.kind!=='ded' && i.fixed);
  const varItems = c.items.filter(i=>!i.fixed);
  const prods = c.products||[];
  const tot = sumLines(lines);
  const p = P(S.per);
  let h = `<div class="kpi">
    <div>Số người<b>${lines.length}</b></div><div>Tổng thu nhập<b>${m0(tot.gross)}</b></div>
    <div>BH NLĐ đóng<b>${m0(tot.bhNLD)}</b></div><div>BH + KPCĐ DN đóng<b>${m0(tot.bhDN+tot.kpcd)}</b></div>
    <div>Thuế TNCN khấu trừ<b>${m0(tot.tax)}</b></div><div>Thực lĩnh<b>${m0(tot.net)}</b></div></div>
  <div class="card"><div class="bar"><h3 style="margin:0;flex:1">Bảng thanh toán tiền lương tháng ${perLabel(S.per)} ${locked?'<span class="tag w">Đã chốt</span>':''}</h3>
    ${locked ? `<button class="btn" onclick="unlockPayroll()">Mở chốt</button>` : `<button class="btn" onclick="syncTimesheet()">Lấy công từ bảng chấm công</button><button class="btn" onclick="addMissing()">Cập nhật danh sách NV</button><button class="btn pri" onclick="lockPayroll()">Chốt bảng lương</button>`}
    <button class="btn" onclick="openCompare()" title="Rà biến động so với tháng trước: người mới, nghỉ, thay đổi lớn">So với tháng trước</button>
    <button class="btn" onclick="exportPayroll()">Xuất Excel</button>
    <button class="btn red" onclick="deletePayroll()">Xóa kỳ</button></div>
  <p class="note">Ô nền vàng là ô nhập. Công chuẩn: <b>${stdOf(c, S.per)}</b> ngày • Vùng ${c.region} (lương tối thiểu ${m0(p.min[c.region])}) • Trần BHXH/BHYT ${m0(20*p.ref)} • Trần BHTN ${m0(20*p.min[c.region])} • Ăn ca miễn thuế tối đa ${m0(p.anCa)} • Ngưỡng khấu trừ 10%: ${m0(p.vangLai)}/lần</p>
  <div class="tw"><table id="ptab"><thead><tr>
    <th class="sticky">Họ tên</th><th>Loại</th><th>Công TT</th><th>Phép/Lễ</th><th>Giờ làm<br><small>(theo giờ)</small></th>
    ${prods.map(x=>`<th>SL ${esc(x.name)}<br><small>${m0(x.price)}/${esc(x.unit)}</small></th>`).join('')}
    <th>Khoán/<br>thù lao</th><th>Giờ TC<br>150%</th><th>Giờ TC<br>200%</th><th>Giờ TC<br>300%</th><th>Giờ<br>làm đêm</th>
    <th>Doanh số<br><small>(hoa hồng)</small></th><th>% KPI</th>
    ${varItems.map(i=>`<th>${esc(i.name)}</th>`).join('')}
    <th>Tạm ứng</th><th>Từ thiện<br><small>(giảm trừ)</small></th><th>Không<br>đóng BH</th>
    <th class="grp">Lương chính</th>${fixedItems.map(i=>`<th class="grp">${esc(i.name)}</th>`).join('')}
    <th class="grp">Tăng ca + đêm</th><th class="grp">KPI</th><th class="grp">Hoa hồng</th><th class="grp">Tổng thu nhập</th>
    <th class="grp">Lương đóng BH</th><th class="grp">BHXH 8%</th><th class="grp">BHYT 1,5%</th><th class="grp">BHTN 1%</th><th class="grp">Đoàn phí</th>
    <th class="grp">Miễn thuế</th><th class="grp">TN chịu thuế</th><th class="grp">Giảm trừ GC</th><th class="grp">TN tính thuế</th><th class="grp">Thuế TNCN</th>
    <th class="grp">Thực lĩnh</th><th class="grp">DN đóng BH</th><th class="grp">KPCĐ 2%</th>
  </tr></thead><tbody>`;
  const dis = locked ? 'disabled' : '';
  lines.forEach(L => {
    const e = L.emp, r = L.r, k = L.k, id = L.key || e.id;   // L.key: dòng tách đoạn (mốc lương giữa tháng)
    const segTxt = L.seg ? `<br><span class="tag w" title="Có mốc thay đổi HĐ/lương trong tháng – xem Lịch sử ở tab Nhân viên">Ngày ${L.seg[0]}–${L.seg[1]}: ${money(e.payType==='hour'?e.hourRate:e.baseSalary)}</span>` : '';
    const inp = (f, val, en=true) => `<input class="${/sales|advance|charity|khoan|vars/.test(f)?'mn':''}" data-id="${id}" data-f="${f}" value="${val===''||val==null?'':esc(fmtIn(val))}" ${(!en||locked)?'disabled':''}>`;
    h += `<tr data-row="${id}"><td class="sticky" title="${esc(CONTRACTS[e.contract].t)}"><b>${esc(e.name)}</b><br><small style="color:#888">${esc(e.position||'')}</small>${segTxt}</td>
      <td><span class="tag">${({month:'Tháng',hour:'Giờ',product:'SP',khoan:'Khoán'})[e.payType]}</span></td>
      <td>${inp('days', r.days)}</td><td>${inp('leave', r.leave)}</td><td>${inp('hours', r.hours, e.payType==='hour')}</td>
      ${prods.map(x=>`<td>${inp('prod.'+x.id, (r.prod||{})[x.id]||'', e.payType==='product')}</td>`).join('')}
      <td>${inp('khoan', r.khoan, e.payType==='khoan')}</td>
      <td>${inp('ot150', r.ot150)}</td><td>${inp('ot200', r.ot200)}</td><td>${inp('ot300', r.ot300)}</td><td>${inp('night', r.night)}</td>
      <td>${inp('sales', r.sales)}</td><td>${inp('kpiPct', r.kpiPct)}</td>
      ${varItems.map(i=>`<td>${inp('vars.'+i.id, (r.vars||{})[i.id]||'')}</td>`).join('')}
      <td>${inp('advance', r.advance)}</td><td>${inp('charity', r.charity)}</td>
      <td class="c"><input type="checkbox" style="width:auto" data-id="${id}" data-f="noBH" ${r.noBH?'checked':''} ${dis}></td>
      ${outCells(k, fixedItems)}</tr>`;
  });
  const T = (f)=>`<td class="n">${m0(tot[f])}</td>`;
  h += `<tr class="tot"><td class="sticky">TỔNG CỘNG</td><td colspan="${12+prods.length+varItems.length+3-1}"></td>
    ${T('main')}${fixedItems.map(i=>`<td class="n">${m0(tot.items[i.id]||0)}</td>`).join('')}${T('otTotal')}${T('kpi')}${T('comm')}${T('gross')}${T('bhBase')}${T('nBHXH')}${T('nBHYT')}${T('nBHTN')}${T('union')}${T('exempt')}${T('tnct')}${T('giamTru')}${T('tntt')}${T('tax')}${T('net')}${T('bhDN')}${T('kpcd')}</tr>`;
  h += `</tbody></table></div>
  <p class="note">• Tăng ca tính theo đơn giá giờ = lương cơ bản / công chuẩn / 8 (NV theo giờ dùng đơn giá giờ). Từ kỳ tính thuế 2026, toàn bộ tiền lương làm thêm giờ, làm đêm của cá nhân cư trú được miễn thuế (có thể tắt ở Tham số luật).<br>
  • Lương đóng BH = mức khai trên hồ sơ NV, nếu để trống = lương cơ bản + phụ cấp có tick "Tính BH"; áp sàn lương tối thiểu vùng và trần 20 lần mức tham chiếu (BHTN: 20 lần lương tối thiểu vùng).<br>
  • Tick "Không đóng BH" cho tháng NLĐ nghỉ không lương/ốm từ 14 ngày làm việc trở lên (bảng chấm công tự tick khi đồng bộ).</p></div>`;
  v.innerHTML = h;
  const tb = $('#ptab');
  tb.addEventListener('input', onRowInput);
  tb.addEventListener('change', e => { if(e.target.type==='checkbox') onRowInput(e); else if(e.target.dataset.f) e.target.value = e.target.value ? fmtIn(e.target.dataset.f.match(/days|leave|hours|ot|night|kpiPct|prod/) ? pq(e.target.value) : pm(e.target.value)) : ''; });
}
function outCells(k, fixedItems){
  const n = (v, cls='out', title='') => `<td class="n ${cls}" ${title?`title="${esc(title)}"`:''}>${money(v)}</td>`;
  return n(k.main,'out', k.prodAmt?('Tiền sản phẩm: '+m0(k.prodAmt)):'') + fixedItems.map(i=>n(k.items[i.id])).join('') + n(k.otTotal,'out','Miễn thuế: '+m0(k.otEx)) + n(k.kpi) + n(k.comm) +
    `<td class="n out"><b>${money(k.gross)}</b></td>` + n(k.bhBase) + n(k.nBHXH) + n(k.nBHYT) + n(k.nBHTN) + n(k.union) +
    n(k.exempt) + n(k.tnct) + n(k.giamTru,'out', k.method==='prog'?`Bản thân + ${k.deps} NPT`:'') + n(k.tntt) +
    `<td class="n out" title="${esc(TAXM[k.method]+(k.note?' – '+k.note:''))}">${money(k.tax)}${k.method!=='prog'?` <span class="tag ${k.note?'w':''}">${k.method==='flat'?'10%':k.method==='nonres'?'20%':'—'}</span>`:''}</td>` +
    `<td class="n net">${m0(k.net)}</td>` + n(k.bhDN) + n(k.kpcd);
}
function onRowInput(e){
  const el = e.target, id = el.dataset.id, f = el.dataset.f; if(!id||!f) return;
  const c = co(), pr = c.payrolls[S.per]; if(pr.locked) return;
  const r = pr.rows[id];
  if(f==='noBH') r.noBH = el.checked;
  else if(f.startsWith('prod.')){ r.prod = r.prod||{}; r.prod[f.slice(5)] = pq(el.value); }
  else if(f.startsWith('vars.')){ r.vars = r.vars||{}; r.vars[f.slice(5)] = pm(el.value); }
  else if(['sales','advance','charity'].includes(f)) r[f] = pm(el.value);
  else if(f==='khoan') r.khoan = el.value.trim()==='' ? '' : pm(el.value);
  else r[f] = el.value.trim()==='' ? 0 : pq(el.value);
  // Tính lại mọi dòng của NV này (tháng tách đoạn: thuế lũy tiến gộp nên dòng kia cũng đổi)
  const lines = payrollLines(c, S.per), tot = sumLines(lines), empId = id.split('~')[0];
  const fixedItems = c.items.filter(i=>i.kind!=='ded' && i.fixed);
  lines.filter(L => L.emp.id === empId).forEach(L => {
    const tr = document.querySelector(`tr[data-row="${L.key || L.emp.id}"]`); if(!tr) return;
    const tmp = document.createElement('tbody'); tmp.innerHTML = `<tr>${outCells(L.k, fixedItems)}</tr>`;
    const outs = tr.querySelectorAll('td.out, td.net'); const news = tmp.querySelectorAll('td');
    outs.forEach((td, i) => { if(news[i]) td.outerHTML = news[i].outerHTML; });
  });
  // cập nhật dòng tổng
  const totTr = document.querySelector('#ptab tr.tot'); const tds = totTr.querySelectorAll('td.n');
  const vals = [tot.main, ...fixedItems.map(i=>tot.items[i.id]||0), tot.otTotal, tot.kpi, tot.comm, tot.gross, tot.bhBase, tot.nBHXH, tot.nBHYT, tot.nBHTN, tot.union, tot.exempt, tot.tnct, tot.giamTru, tot.tntt, tot.tax, tot.net, tot.bhDN, tot.kpcd];
  tds.forEach((td,i)=> td.textContent = m0(vals[i]));
  const kp = document.querySelectorAll('.kpi b');
  [lines.length, tot.gross, tot.bhNLD, tot.bhDN+tot.kpcd, tot.tax, tot.net].forEach((x,i)=> kp[i].textContent = m0(x));
  save();
}
