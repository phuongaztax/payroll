/* features/employees.js
 * Tab Nhân viên: danh sách, form sửa, nhập/xuất Excel.
 * Phụ thuộc: core/defaults, engine/history, features/history (openHist), ui/xlsx
 */
/* ================= TAB NHÂN VIÊN ================= */
function vEmps(v, c){
  const fixed = c.items.filter(i=>i.fixed && i.kind!=='ded');
  let h = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">Danh sách nhân viên – ${esc(c.name)} (${c.employees.length})</h3>
    <button class="btn pri" onclick="editEmp()">+ Thêm nhân viên</button>
    <button class="btn" onclick="empTemplate()">Tải mẫu Excel</button>
    <label class="btn">Nhập từ Excel<input type="file" accept=".xlsx,.xls" style="display:none" onchange="importEmps(this)"></label>
    <button class="btn" onclick="exportEmps()">Xuất danh sách</button></div>${empExpiryNote(c)}
    <div class="tw"><table><thead><tr><th>#</th><th>Mã NV / CCCD</th><th>Họ tên</th><th>Chức vụ</th><th>Loại hợp đồng</th><th>Hình thức lương</th><th>Lương CB / đơn giá</th>
    ${fixed.map(i=>`<th>${esc(i.name)}</th>`).join('')}<th>Lương đóng BH</th><th>NPT</th><th>Ghi chú</th><th>Trạng thái</th><th></th></tr></thead><tbody>`;
  c.employees.forEach((e,i) => {
    const notes = [];
    if(e.multiPlace) notes.push('Làm nhiều nơi'); if(!e.joinBH) notes.push('Không BH'); else if(e.bhyt===false) notes.push('BHYT nơi khác');
    if(e.selfDeduct===false && contractTax(e)==='prog') notes.push('Không GT bản thân'); if(e.commit08) notes.push('Cam kết 08'); if(e.union) notes.push('Đoàn viên');
    if(e.taxMethod && e.taxMethod!=='auto') notes.push(TAXM[e.taxMethod]);
    h += `<tr><td class="c">${i+1}</td><td>${esc(e.code)}</td><td><b>${esc(e.name)}</b></td><td>${esc(e.position)}</td><td>${CONTRACTS[e.contract].t}</td><td>${PAYTYPES[e.payType]}</td>
      <td class="n">${e.payType==='hour'? m0(e.hourRate)+'/giờ' : money(e.baseSalary)}</td>
      ${fixed.map(it=>`<td class="n">${money((e.allow||{})[it.id])}</td>`).join('')}
      <td class="n">${pm(e.bhSalary)?m0(e.bhSalary):(e.joinBH?'<small>tự động</small>':'–')}</td><td class="c">${e.deps||0}</td>
      <td>${notes.map(x=>`<span class="tag">${x}</span>`).join(' ')}</td><td>${e.active===false?'<span class="tag w">Nghỉ việc</span>':'Đang làm'}</td>
      <td class="nw"><button class="btn sm" onclick="editEmp('${e.id}')">Sửa</button> <button class="btn sm" onclick="openHist('${e.id}')" title="Quá trình HĐ & lương: tăng lương, phụ lục, gia hạn HĐ">Lịch sử${(e.hist||[]).length ? ' ('+(e.hist.length-1)+')' : ''}</button> <button class="btn sm red" onclick="delEmp('${e.id}')">Xóa</button></td></tr>`;
  });
  h += `</tbody></table></div></div>`;
  v.innerHTML = h;
}
/* Nhắc HĐ có thời hạn sắp hết (30 ngày) hoặc đã hết – theo mốc HĐ mới nhất trong Lịch sử */
function empExpiryNote(c){
  const today = new Date().toISOString().slice(0,10);
  const list = c.employees.filter(e => e.active !== false).map(e => ({e, x: contractExpiry(e, today, 30)})).filter(o => o.x);
  if(!list.length) return '';
  return `<div class="warnbox"><b>Hợp đồng sắp hết hạn / đã hết hạn:</b> ${list.map(({e, x}) => `<a href="#" onclick="openHist('${e.id}');return false">${esc(e.name)}</a> (${x.to.split('-').reverse().join('/')}${x.left < 0 ? ', đã hết '+(-x.left)+' ngày' : ', còn '+x.left+' ngày'})`).join(' · ')}. Ký gia hạn hoặc HĐ mới thì thêm mốc ở <b>Lịch sử</b>.</div>`;
}
function editEmp(id){
  const c = co(); const e = id ? c.employees.find(x=>x.id===id) : newEmp();
  const fixed = c.items.filter(i=>i.fixed && i.kind!=='ded');
  const sel = (n, obj, val) => `<select name="${n}">${Object.entries(obj).map(([k,t])=>`<option value="${k}" ${k===val?'selected':''}>${typeof t==='string'?t:t.t}</option>`).join('')}</select>`;
  const inp = (n, l, val, type='text') => `<label class="f">${l}<input name="${n}" type="${type}" value="${esc(type==='text' && typeof val==='number' ? (val? m0(val):'') : (val??''))}"></label>`;
  const ck = (n, l, val) => `<label class="ck"><input type="checkbox" name="${n}" ${val?'checked':''}> ${l}</label>`;
  openModal(`<h2>${id?'Sửa':'Thêm'} nhân viên</h2><form id="ef">
    <h3 class="note">Thông tin chung</h3><div class="grid">
    ${inp('code','Mã NV / Số CCCD', e.code)}${inp('name','Họ và tên', e.name)}${inp('mst','MST cá nhân (nếu khác CCCD)', e.mst)}
    ${inp('position','Chức vụ', e.position)}${inp('dept','Bộ phận', e.dept)}${inp('bank','Ngân hàng / số tài khoản nhận lương', e.bank)}
    ${inp('start','Ngày vào làm', e.start, 'date')}${inp('end','Ngày nghỉ việc', e.end, 'date')}
    <label class="f">Loại hợp đồng${sel('contract', CONTRACTS, e.contract)}</label>
    <label class="f">Hình thức trả lương${sel('payType', PAYTYPES, e.payType)}</label></div>
    <h3 class="note" style="margin-top:14px">Lương & phụ cấp cố định (mức đủ công)</h3><div class="grid">
    ${inp('baseSalary','Lương cơ bản / lương khoán tháng', e.baseSalary)}${inp('hourRate','Đơn giá giờ (lương theo giờ)', e.hourRate)}
    ${inp('kpiBase','Mức thưởng KPI (đạt 100%)', e.kpiBase)}${inp('commRate','Tỷ lệ hoa hồng trên doanh số (%)', String(e.commRate||0).replace('.',','))}
    ${fixed.map(it=>inp('allow.'+it.id, it.name + (it.prorate?' (theo công)':''), (e.allow||{})[it.id]||0)).join('')}</div>
    <h3 class="note" style="margin-top:14px">Bảo hiểm</h3><div class="grid">
    ${inp('bhSalary','Lương đóng BH (để trống = tự tính)', e.bhSalary)}
    ${ck('joinBH','Tham gia BHXH, BHTN bắt buộc tại đơn vị', e.joinBH)}${ck('bhyt','Đóng BHYT tại đơn vị này', e.bhyt!==false)}${ck('union','Đoàn viên công đoàn (trừ đoàn phí 1%)', e.union)}</div>
    <h3 class="note" style="margin-top:14px">Thuế TNCN</h3><div class="grid">
    <label class="f">Phương pháp khấu trừ${sel('taxMethod', TAXM, e.taxMethod||'auto')}</label>
    ${inp('deps','Số người phụ thuộc đăng ký tại đây', e.deps||0, 'number')}
    ${ck('selfDeduct','Giảm trừ bản thân tại đơn vị này', e.selfDeduct!==false)}${ck('commit08','Có cam kết 08/CK-TNCN (không khấu trừ 10%)', e.commit08)}
    ${ck('multiPlace','Làm việc nhiều nơi', e.multiPlace)}${ck('active','Đang làm việc', e.active!==false)}</div>
    ${(e.hist||[]).length ? `<p class="warnbox">Nhân viên này đã có lịch sử HĐ & lương: sửa lương / phụ cấp / loại HĐ ở đây là <b>sửa mốc mới nhất</b>. Tăng lương, ký phụ lục, gia hạn HĐ thì dùng nút <b>Lịch sử</b> để các kỳ trước giữ mức cũ.</p>` : ''}
    <p class="note">Làm nhiều nơi: BHXH, BHTN đóng tại mỗi nơi có HĐLĐ; BHYT chỉ đóng tại nơi có lương cao nhất → bỏ tick "Đóng BHYT tại đơn vị này" nếu nơi khác cao hơn. Giảm trừ gia cảnh bản thân và người phụ thuộc chỉ đăng ký tại một nơi trả thu nhập.</p>
    <div class="bar" style="margin-top:12px"><button type="submit" class="btn pri">Lưu</button><button type="button" class="btn" onclick="closeModal()">Hủy</button></div></form>`);
  const f = $('#ef');
  f.contract.addEventListener('change', () => { const ct = CONTRACTS[f.contract.value]; f.joinBH.checked = ct.bh; if(f.contract.value==='ctv') f.payType.value='khoan'; });
  f.addEventListener('submit', ev => {
    ev.preventDefault();
    const g = n => f.elements[n];
    ['code','name','mst','position','dept','bank','start','end','contract','payType','taxMethod'].forEach(n => e[n] = g(n).value.trim());
    ['baseSalary','hourRate','kpiBase','bhSalary'].forEach(n => e[n] = pm(g(n).value));
    e.commRate = pq(g('commRate').value); e.deps = +g('deps').value||0;
    ['joinBH','bhyt','union','selfDeduct','commit08','multiPlace','active'].forEach(n => e[n] = g(n).checked);
    e.allow = e.allow||{}; fixed.forEach(it => e.allow[it.id] = pm(g('allow.'+it.id).value));
    if(!e.name){ alert('Nhập họ tên'); return; }
    if((e.hist||[]).length) histSyncLatest(e);
    if(!id) c.employees.push(e);
    closeModal(); render(); toast('Đã lưu nhân viên');
  });
}
function delEmp(id){ const c = co(); if(!confirm('Xóa nhân viên này? (Bảng lương đã chốt vẫn giữ số liệu)')) return; c.employees = c.employees.filter(x=>x.id!==id); render(); }
const EMP_COLS = [['code','Mã NV/CCCD'],['name','Họ tên'],['mst','MST'],['position','Chức vụ'],['dept','Bộ phận'],['contract','Loại HĐ (khongxdth/xdth/duoi3/thuviec/ctv/khongcutru)'],['payType','Hình thức lương (month/hour/product/khoan)'],['baseSalary','Lương cơ bản'],['hourRate','Đơn giá giờ'],['bhSalary','Lương đóng BH'],['deps','Số NPT'],['kpiBase','Mức KPI'],['commRate','% hoa hồng'],['start','Ngày vào làm (yyyy-mm-dd)'],['bank','Ngân hàng/STK']];
function empTemplate(){
  if(!needX()) return; const c = co(); const fixed = c.items.filter(i=>i.fixed && i.kind!=='ded');
  const head = [...EMP_COLS.map(x=>x[1]), ...fixed.map(i=>i.name)];
  const ws = XLSX.utils.aoa_to_sheet([head, ['079085001234','Nguyễn Văn A','','Nhân viên','Kinh doanh','xdth','month',10000000,0,0,1,0,0,'2026-01-01','', ...fixed.map(()=>0)]]);
  ws['!cols'] = head.map(()=>({wch:18}));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'NhanVien'); XLSX.writeFile(wb, 'Mau_nhap_nhan_vien.xlsx');
}
function exportEmps(){
  if(!needX()) return; const c = co(); const fixed = c.items.filter(i=>i.fixed && i.kind!=='ded');
  const head = [...EMP_COLS.map(x=>x[1]), ...fixed.map(i=>i.name)];
  const rows = c.employees.map(e => [...EMP_COLS.map(([k])=>e[k]??''), ...fixed.map(i=>(e.allow||{})[i.id]||0)]);
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]); ws['!cols'] = head.map(()=>({wch:18}));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'NhanVien'); XLSX.writeFile(wb, 'Nhan_vien_'+slug(c.name)+'.xlsx');
}
function importEmps(inp){
  if(!needX()) return; const file = inp.files[0]; if(!file) return; const c = co();
  const fixed = c.items.filter(i=>i.fixed && i.kind!=='ded');
  const rd = new FileReader();
  rd.onload = ev => {
    const wb = XLSX.read(ev.target.result, {type:'array'}); const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:''});
    let add=0, upd=0;
    aoa.slice(1).forEach(row => {
      if(!row[1]) return;
      const o = {}; EMP_COLS.forEach(([k],i)=> o[k] = row[i]);
      ['baseSalary','hourRate','bhSalary','kpiBase'].forEach(k=>o[k]=pm(o[k])); o.deps = +o.deps||0; o.commRate = pq(o.commRate);
      if(!CONTRACTS[o.contract]) o.contract = 'xdth'; if(!PAYTYPES[o.payType]) o.payType = 'month';
      o.code = String(o.code||''); o.start = String(o.start||'');
      o.allow = {}; fixed.forEach((it,i)=> o.allow[it.id] = pm(row[EMP_COLS.length+i]));
      o.joinBH = CONTRACTS[o.contract].bh;
      const ex = o.code && c.employees.find(x=>x.code===o.code);
      if(ex){ Object.assign(ex, o); upd++; } else { c.employees.push(newEmp(o)); add++; }
    });
    render(); toast(`Đã thêm ${add}, cập nhật ${upd} nhân viên`);
  };
  rd.readAsArrayBuffer(file);
}
