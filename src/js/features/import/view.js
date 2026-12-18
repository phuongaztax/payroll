/* features/import/view.js
 * Kiểm tra mẫu DN – giao diện tải file, gán mẫu, thiết lập cột. Giữ phiên IMP.
 * Phụ thuộc: parser, rules, ui/shell
 */
let IMP = {files:[], result:null};
function vImport(v, c){
  c.templates = c.templates||[];
  const p = P(S.per);
  let h = `<div class="card"><div class="bar"><h3 style="margin:0;flex:1">1. Tải file bảng lương, bảng thưởng của doanh nghiệp – kỳ ${perLabel(S.per)}</h3>
    <label class="btn pri">Chọn file Excel…<input type="file" accept=".xlsx,.xls,.xlsm" multiple style="display:none" onchange="impLoad(this)"></label>
    <button class="btn" onclick="impDemo(false)">Dùng file thử (có lỗi cố ý)</button><button class="btn" onclick="impDemo(true)">Tải file thử về máy</button>
    ${IMP.files.length?'<button class="btn red" onclick="impClear()">Bỏ các file đã tải</button>':''}</div>
    <p class="note">Mỗi doanh nghiệp một mẫu khác nhau: lần đầu bạn thiết lập cột cho từng sheet (phần mềm tự đoán sẵn), mẫu được lưu cho công ty này, các tháng sau tải file lên là tự nhận mẫu. Có thể tải cùng lúc bảng lương và nhiều bảng thưởng riêng (KPI, doanh số, thưởng khác) – phần mềm ghép theo CCCD/mã NV hoặc họ tên để tính thuế TNCN gộp trong tháng.</p>`;
  if(IMP.files.length){
    h += `<div class="tw"><table><thead><tr><th>File</th><th>Sheet</th><th>Dòng NV</th><th>Áp dụng mẫu</th><th></th></tr></thead><tbody>`;
    IMP.files.forEach((f, fi) => f.sheets.forEach((sh, si) => {
      const t = c.templates.find(x=>x.id===sh.tpl);
      h += `<tr><td>${esc(f.name)}</td><td>${esc(sh.name)}</td><td class="c">${sh.rows}</td>
        <td><select style="text-align:left;min-width:260px" onchange="impAssign(${fi},${si},this.value)">
          <option value="">— Bỏ qua sheet này —</option>
          ${c.templates.map(x=>`<option value="${x.id}" ${x.id===sh.tpl?'selected':''}>${esc(x.name)} (${x.kind==='bonus'?'bảng thưởng':'bảng lương'})</option>`).join('')}
          <option value="__salary">+ Tạo mẫu mới: BẢNG LƯƠNG</option><option value="__bonus">+ Tạo mẫu mới: BẢNG THƯỞNG</option></select></td>
        <td>${t?`<button class="btn sm" onclick="editTpl('${t.id}',${fi},${si})">Thiết lập cột</button>`:''}</td></tr>`;
    }));
    h += `</tbody></table></div>
    <div class="bar" style="margin-top:10px"><button class="btn pri" onclick="impRun()">2. Tính lại & đối chiếu</button>
    <button class="btn pri" onclick="impPreview()" title="Ghi số liệu của DN thành kỳ lương đã chốt (file có cột Tháng → nhiều kỳ)">Nhập vào bảng lương (giữ số DN)</button>
    <span class="note">Dung sai làm tròn: <input id="tol" value="${m0(S.tol??1000)}" style="width:80px;border:1px solid var(--line);border-radius:5px;padding:3px 6px"> đ</span></div>`;
  }
  h += `</div>`;
  if(c.templates.length){
    h += `<div class="card"><h3>Mẫu đã lưu của ${esc(c.name)}</h3><div class="tw"><table><thead><tr><th>Tên mẫu</th><th>Loại</th><th>Số cột đã gán</th><th>Khoản thu nhập</th><th></th></tr></thead><tbody>
    ${c.templates.map(t=>`<tr><td><b>${esc(t.name)}</b></td><td>${t.kind==='bonus'?'Bảng thưởng':'Bảng lương'}</td><td class="c">${t.cols.filter(x=>x.role!=='ignore').length}</td>
      <td>${t.cols.filter(x=>x.role==='income').map(x=>`<span class="tag">${esc(x.label)}</span>`).join(' ')}</td>
      <td><button class="btn sm red" onclick="delTpl('${t.id}')">Xóa</button></td></tr>`).join('')}</tbody></table></div></div>`;
  }
  if(IMP.result && IMP.result.co===c.id) h += impResultHTML(c);
  v.innerHTML = h;
}
function impClear(){ IMP = {files:[], result:null}; render(); }
function impLoad(inp){
  if(!needX()) return; const files = [...inp.files]; let left = files.length;
  files.forEach(file => { const rd = new FileReader(); rd.onload = e => { impAddBuf(file.name, e.target.result); if(--left===0){ render(); toast('Đã đọc '+files.length+' file'); } }; rd.readAsArrayBuffer(file); });
}
function impAddBuf(name, buf){
  const c = co(); const wb = XLSX.read(buf, {type:'array'});
  const f = {name, buf, sheets:[]};
  wb.SheetNames.forEach(sn => {
    const ws = wb.Sheets[sn]; if(!ws['!ref']) return;
    const ps = parseSheet(ws); const rows = dataRowsRaw(ps, null).length; if(!rows) return;
    const t = matchTemplate(c, ps);
    f.sheets.push({name:sn, rows, tpl: t ? t.id : ''});
  });
  IMP.files = IMP.files.filter(x=>x.name!==name); IMP.files.push(f); IMP.result = null;
}
function impSheet(fi, si){ const f = IMP.files[fi]; const wb = XLSX.read(f.buf, {type:'array'}); return wb.Sheets[f.sheets[si].name]; }
function impAssign(fi, si, val){
  const c = co(), sh = IMP.files[fi].sheets[si];
  if(val==='__salary' || val==='__bonus'){
    const ps = parseSheet(impSheet(fi, si));
    const t = {id:uid(), name:(val==='__bonus'?'Bảng thưởng – ':'Bảng lương – ')+sh.name, kind: val==='__bonus'?'bonus':'salary', h:ps.h, std:'', cols:autoCols(ps), sig:sigOf(ps.labels)};
    c.templates.push(t); sh.tpl = t.id; save(); editTpl(t.id, fi, si); return;
  }
  sh.tpl = val; IMP.result = null; render();
}
function delTpl(id){ const c = co(); if(!confirm('Xóa mẫu này?')) return; c.templates = c.templates.filter(t=>t.id!==id); IMP.files.forEach(f=>f.sheets.forEach(s=>{ if(s.tpl===id) s.tpl=''; })); render(); }
function editTpl(id, fi, si, hOverride){
  const c = co(), t = c.templates.find(x=>x.id===id); const ws = impSheet(fi, si);
  const ps = parseSheet(ws, hOverride!=null ? hOverride : t.h);
  if(hOverride!=null){ t.h = hOverride; t.cols = autoCols(ps); t.sig = sigOf(ps.labels); }
  const nameC = (t.cols.find(x=>x.role==='name')||{}).c;
  const rows = dataRowsRaw(ps, nameC);
  const sample = rows.length ? ps.aoa[rows[0]] : [];
  const opt = (sel) => { let g='', out=''; ROLES.forEach(([k,tt,gr]) => { if(gr!==g){ if(g) out+='</optgroup>'; if(gr) out+=`<optgroup label="${gr}">`; g=gr; } out += `<option value="${k}" ${k===sel?'selected':''}>${tt}</option>`; }); return out+'</optgroup>'; };
  openModal(`<h2>Thiết lập cột – ${esc(IMP.files[fi].sheets[si].name)}</h2>
    <div class="grid"><label class="f">Tên mẫu<input id="tName" value="${esc(t.name)}"></label>
    <label class="f">Loại bảng<select id="tKind"><option value="salary" ${t.kind!=='bonus'?'selected':''}>Bảng lương</option><option value="bonus" ${t.kind==='bonus'?'selected':''}>Bảng thưởng (KPI, doanh số…)</option></select></label>
    <label class="f">Dòng tiêu đề (số dòng trong Excel)<span style="display:flex;gap:6px"><input id="tH" type="number" value="${ps.h+ps.offR+1}" style="flex:1"><button class="btn sm" type="button" onclick="editTpl('${id}',${fi},${si},+document.getElementById('tH').value-1-${ps.offR})">Dò lại cột</button></span></label>
    <label class="f">Công chuẩn khi file không có cột (để trống = theo thiết lập công ty: ${stdOf(c, S.per)})<input id="tStd" value="${esc(t.std||'')}"></label></div>
    <p class="note">Tiêu đề ${ps.sub?'2 tầng':'1 tầng'} • ${rows.length} dòng nhân viên được nhận diện. Cột "Đầu vào" là số liệu gốc; cột "DN tự tính" là cột phần mềm sẽ tính lại để so. Khoản thu nhập: chọn có tính BH không và cách tính thuế.</p>
    <div class="tw" style="max-height:52vh"><table><thead><tr><th>Cột</th><th>Tiêu đề trong file</th><th>Dòng NV đầu</th><th>Vai trò</th><th>Tính BH</th><th>Thuế TNCN</th><th>Mức miễn tối đa</th></tr></thead><tbody>
    ${t.cols.map((x,i)=>`<tr data-ci="${i}"><td class="c">${colL(x.c+ps.offC)}</td><td style="white-space:normal;min-width:200px">${esc(x.label)}</td><td class="n">${esc(sample[x.c]===''||sample[x.c]==null?'':(typeof sample[x.c]==='number'?m0(sample[x.c]):sample[x.c]))}</td>
      <td><select data-k="role" style="text-align:left;min-width:220px">${opt(x.role)}</select></td>
      <td class="c">${x.role==='income'?`<input type="checkbox" data-k="bh" ${x.bh?'checked':''} style="width:auto">`:''}</td>
      <td>${x.role==='income'?`<select data-k="tax" style="text-align:left">${Object.entries(TAXKIND).map(([k,tt])=>`<option value="${k}" ${x.tax===k?'selected':''}>${tt}</option>`).join('')}</select>`:''}</td>
      <td>${x.role==='income'&&x.tax==='cap'?`<input data-k="cap" value="${m0(x.cap||0)}">`:''}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="bar" style="margin-top:12px"><button class="btn pri" onclick="saveTpl('${id}')">Lưu mẫu</button><button class="btn" onclick="closeModal();render()">Đóng</button></div>`);
  document.querySelectorAll('#mbox tr[data-ci] [data-k]').forEach(el => el.addEventListener('change', () => {
    const x = t.cols[+el.closest('tr').dataset.ci], k = el.dataset.k;
    x[k] = el.type==='checkbox' ? el.checked : (k==='cap' ? pm(el.value) : el.value);
    t.name = $('#tName').value; t.kind = $('#tKind').value; t.std = $('#tStd').value;
    if(k==='role' || k==='tax') editTpl(id, fi, si);
  }));
}
function saveTpl(id){
  const c = co(), t = c.templates.find(x=>x.id===id);
  t.name = $('#tName').value || t.name; t.kind = $('#tKind').value; t.std = $('#tStd').value.trim();
  const miss = ['name'].filter(r=>!t.cols.some(x=>x.role===r));
  if(miss.length){ alert('Cần chọn cột Họ tên.'); return; }
  IMP.result = null; save(); closeModal(); render(); toast('Đã lưu mẫu – tháng sau tự nhận diện');
}
