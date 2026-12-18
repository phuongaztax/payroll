/* features/company.js
 * Tab Thiết lập công ty: thông tin, danh mục khoản, sản phẩm; thêm/xóa công ty.
 * Phụ thuộc: core/defaults, ui/shell
 */

function addCompany(){
  const name = prompt('Tên công ty mới:'); if(!name){ render(); return; }
  const c = {id:uid(), name, mst:'', address:'', region:'I', stdDays:26, kpcd:true, tnld:0.5, items:defItems(), products:[], employees:[], payrolls:{}, timesheets:{}};
  S.companies.push(c); S.cur = c.id; S.tab = 'company'; render(); toast('Đã thêm công ty');
}

/* ================= TAB THIẾT LẬP CÔNG TY ================= */
function vCompany(v, c){
  v.innerHTML = `<div class="card"><h3>Thông tin công ty</h3><div class="grid">
    <label class="f">Tên công ty<input data-c="name" value="${esc(c.name)}"></label>
    <label class="f">Mã số thuế<input data-c="mst" value="${esc(c.mst)}"></label>
    <label class="f">Địa chỉ<input data-c="address" value="${esc(c.address)}"></label>
    <label class="f">Vùng lương tối thiểu<select data-c="region">${['I','II','III','IV'].map(r=>`<option ${c.region===r?'selected':''}>${r}</option>`).join('')}</select></label>
    <label class="f">Cách tính công chuẩn<select data-c="stdMode"><option value="fixed" ${(c.stdMode||'fixed')==='fixed'?'selected':''}>Cố định số ngày</option><option value="t2t7" ${c.stdMode==='t2t7'?'selected':''}>Theo lịch tháng: T2–T7</option><option value="t2t6" ${c.stdMode==='t2t6'?'selected':''}>Theo lịch tháng: T2–T6</option></select></label>
    <label class="f">Số ngày công chuẩn cố định<input data-c="stdDays" type="number" step="0.5" value="${c.stdDays}"></label>
    <label class="f">Tỷ lệ BH TNLĐ-BNN DN đóng (%)<input data-c="tnld" type="number" step="0.1" value="${c.tnld}"></label>
    <label class="ck"><input type="checkbox" data-c="kpcd" ${c.kpcd?'checked':''}> Trích kinh phí công đoàn 2%</label></div>
    ${isAdmin()?'<div class="bar" style="margin-top:10px"><button class="btn red" onclick="delCompany()">Xóa công ty này</button></div>':''}</div>
  <div class="card"><div class="bar"><h3 style="margin:0;flex:1">Danh mục khoản thu nhập / khấu trừ</h3><button class="btn" onclick="addItem()">+ Thêm khoản</button></div>
    <p class="note">"Cố định" = khai mức trên hồ sơ nhân viên, tự lặp hằng tháng (có thể chia theo ngày công). Không cố định = nhập số tiền mỗi kỳ trên bảng lương (thưởng, trợ cấp…). KPI và hoa hồng có sẵn trên bảng lương.</p>
    <div class="tw"><table><thead><tr><th>Tên khoản</th><th>Loại</th><th>Cố định</th><th>Theo công</th><th>Tính đóng BH</th><th>Thuế TNCN</th><th>Mức miễn tối đa/tháng</th><th></th></tr></thead><tbody>
    ${c.items.map((it,i)=>`<tr data-i="${i}"><td><input data-k="name" value="${esc(it.name)}" style="text-align:left;min-width:180px"></td>
      <td><select data-k="kind"><option value="allow" ${it.kind!=='ded'?'selected':''}>Thu nhập</option><option value="ded" ${it.kind==='ded'?'selected':''}>Khấu trừ</option></select></td>
      <td class="c"><input type="checkbox" data-k="fixed" ${it.fixed?'checked':''} ${it.kind==='ded'?'disabled':''} style="width:auto"></td>
      <td class="c"><input type="checkbox" data-k="prorate" ${it.prorate?'checked':''} ${!it.fixed?'disabled':''} style="width:auto"></td>
      <td class="c"><input type="checkbox" data-k="bh" ${it.bh?'checked':''} ${it.kind==='ded'||!it.fixed?'disabled':''} style="width:auto"></td>
      <td>${it.kind==='ded'?'–':`<select data-k="tax">${Object.entries(TAXKIND).map(([k,t])=>`<option value="${k}" ${it.tax===k?'selected':''}>${t}</option>`).join('')}</select>`}</td>
      <td>${it.tax==='cap'?`<input data-k="cap" value="${m0(it.cap||0)}">`:''}</td>
      <td><button class="btn sm red" onclick="delItem(${i})">Xóa</button></td></tr>`).join('')}</tbody></table></div></div>
  <div class="card"><div class="bar"><h3 style="margin:0;flex:1">Danh mục sản phẩm (lương sản phẩm)</h3><button class="btn" onclick="addProd()">+ Thêm sản phẩm</button></div>
    <div class="tw"><table><thead><tr><th>Tên sản phẩm / công đoạn</th><th>Đơn vị</th><th>Đơn giá</th><th></th></tr></thead><tbody>
    ${(c.products||[]).map((x,i)=>`<tr data-p="${i}"><td><input data-k="name" value="${esc(x.name)}" style="text-align:left"></td><td><input data-k="unit" value="${esc(x.unit)}" style="text-align:left"></td><td><input data-k="price" value="${m0(x.price)}"></td><td><button class="btn sm red" onclick="delProd(${i})">Xóa</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
  v.querySelectorAll('[data-c]').forEach(el => el.addEventListener('change', () => {
    const k = el.dataset.c; c[k] = el.type==='checkbox' ? el.checked : (el.type==='number' ? +el.value : el.value);
    if(k==='name') renderHeader(); save(); toast('Đã lưu');
  }));
  v.querySelectorAll('tr[data-i] [data-k]').forEach(el => el.addEventListener('change', () => {
    const it = c.items[+el.closest('tr').dataset.i], k = el.dataset.k;
    it[k] = el.type==='checkbox' ? el.checked : (k==='cap' ? pm(el.value) : el.value);
    if(it.kind==='ded'){ it.fixed=false; it.bh=false; }
    if(!it.fixed){ it.prorate=false; it.bh=false; }
    render();
  }));
  v.querySelectorAll('tr[data-p] [data-k]').forEach(el => el.addEventListener('change', () => {
    const x = c.products[+el.closest('tr').dataset.p], k = el.dataset.k; x[k] = k==='price' ? pm(el.value) : el.value; save(); toast('Đã lưu');
  }));
}
function addItem(){ co().items.push({id:uid(), name:'Khoản mới', kind:'allow', fixed:false, prorate:false, bh:false, tax:'full'}); render(); }
function delItem(i){ if(confirm('Xóa khoản này?')){ co().items.splice(i,1); render(); } }
function addProd(){ const c=co(); c.products = c.products||[]; c.products.push({id:uid(), name:'Sản phẩm mới', unit:'cái', price:0}); render(); }
function delProd(i){ if(confirm('Xóa sản phẩm?')){ co().products.splice(i,1); render(); } }
function delCompany(id){ if(!needAdmin()) return; const c = id ? S.companies.find(x=>x.id===id) : co(); if(!c) return; if(prompt(`Gõ XOA để xóa toàn bộ dữ liệu của "${c.name}"`)!=='XOA') return; S.companies = S.companies.filter(x=>x.id!==c.id); if(S.cur===c.id) S.cur = S.companies[0]?.id||null; S.tab='clients'; render(); toast('Đã xóa công ty'); }
