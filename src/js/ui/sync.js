/* ui/sync.js
 * Lưu dữ liệu trên MÁY CHỦ khi chạy sau server/ (có phiên đăng nhập window.__PAY). Không có máy chủ: không làm gì (dùng localStorage như cũ).
 *   - syncBoot(): tải mọi công ty + tham số luật từ GET /api/data, trạng thái màn hình (công ty, kỳ, tab) lấy từ localStorage riêng (LS_UI).
 *   - save() (core/state, qua saveHook) → ghi trạng thái màn hình + hẹn ~1 giây sau đẩy các công ty đã đổi (PUT /api/companies/:id, kèm phiên bản).
 *   - Hai người cùng sửa 1 công ty: người lưu sau nhận 409 → báo và tải lại bản trên máy chủ.
 *   - Lần đầu: công ty còn trong localStorage của trình duyệt mà máy chủ chưa có → hỏi đưa lên.
 * Phụ thuộc: core/state (S, saveHook, load2, LS), core/defaults (defSettings), ui/session (sessUser, isAdmin), ui/shell (render, toast)
 */
const LS_UI = 'azPayroll.ui';
const SYNC = {on:false, ver:{}, last:{}, setVer:0, setLast:null, timer:0, busy:false, again:false, err:'', dirty:false};

function syncApi(method, url, body){
  return fetch(url, {method, credentials:'same-origin', headers: body === undefined ? {} : {'Content-Type':'application/json', 'X-PAY':'1'}, body: body === undefined ? undefined : JSON.stringify(body)})
    .then(r => r.json().catch(() => ({})).then(j => ({status:r.status, j})));
}
function syncStatus(t, cls){ const el = $('#syncSt'); if(el){ el.textContent = t; el.className = 'syncst ' + (cls||''); } }

function syncBoot(){
  SYNC.on = true;
  $('#view').innerHTML = '<div class="card"><p>Đang tải dữ liệu từ máy chủ…</p></div>';
  const ub = $('#userBar'); if(ub && !$('#syncSt')) ub.insertAdjacentHTML('afterbegin', '<span id="syncSt" class="syncst"></span>');
  syncApi('GET', '/api/data').then(({status, j}) => {
    if(status === 401){ location.href = '/dang-nhap'; return; }
    if(status !== 200 || !j.companies){ $('#view').innerHTML = `<div class="card"><p>Không tải được dữ liệu từ máy chủ (${esc(j.error||status)}). Tải lại trang để thử lại.</p></div>`; return; }
    let ui = {}; try{ ui = JSON.parse(localStorage.getItem(LS_UI)) || {}; }catch(e){}
    const st = j.settings && j.settings.data, stOk = st && Array.isArray(st.brackets) && st.brackets.length && Array.isArray(st.params) && st.params.length;
    S = Object.assign({}, ui, {settings: stOk ? st : defSettings(), companies: j.companies.map(x => x.data)});   // tham số hỏng/chưa có → mặc định
    j.companies.forEach(x => { SYNC.ver[x.id] = x.version; SYNC.last[x.id] = JSON.stringify(x.data); });
    SYNC.setVer = j.settings ? j.settings.version : 0; SYNC.setLast = stOk ? JSON.stringify(st) : null;
    load2(); saveHook = syncSave; render(); syncStatus('Đã lưu ✓', 'ok');
    syncOfferLocal();
  }).catch(() => { $('#view').innerHTML = '<div class="card"><p>Mất kết nối máy chủ. Tải lại trang để thử lại.</p></div>'; });
  window.addEventListener('beforeunload', e => { if(SYNC.dirty || SYNC.busy){ e.preventDefault(); e.returnValue = ''; } });
}

/* Công ty còn trong trình duyệt (bản chạy không máy chủ trước đây) mà máy chủ chưa có → hỏi đưa lên */
function syncOfferLocal(){
  let loc = null; try{ loc = JSON.parse(localStorage.getItem(LS)); }catch(e){}
  const extra = loc && Array.isArray(loc.companies) ? loc.companies.filter(c => c && c.id && !(c.id in SYNC.ver) && !S.companies.some(x => x.mst && x.mst === c.mst)) : [];
  if(!extra.length) return;
  if(confirm(`Trình duyệt này còn ${extra.length} công ty chưa có trên máy chủ:\n${extra.slice(0,10).map(c => '• '+c.name).join('\n')}${extra.length>10?'\n…':''}\n\nĐưa lên máy chủ để mọi máy đăng nhập đều dùng được?`)){
    extra.forEach(c => S.companies.push(c)); save(); render();
  }
  try{ localStorage.setItem(LS + '.local', localStorage.getItem(LS)); localStorage.removeItem(LS); }catch(e){}   // giữ bản cũ để phòng, không hỏi lại
}

function syncSave(){
  const ui = {}; ['cur','per','tab','rep','tol','board','incEmp','cliF'].forEach(k => { if(S[k] !== undefined) ui[k] = S[k]; });
  try{ localStorage.setItem(LS_UI, JSON.stringify(ui)); }catch(e){}
  SYNC.dirty = true; syncStatus('Chưa lưu…', 'w');
  clearTimeout(SYNC.timer); SYNC.timer = setTimeout(syncFlush, 1000);
}

/* Đẩy thay đổi lên máy chủ: lần lượt từng công ty đã đổi, công ty đã xóa, tham số luật (quản trị) */
async function syncFlush(){
  if(SYNC.busy){ SYNC.again = true; return; }
  SYNC.busy = true; SYNC.again = false; SYNC.dirty = false; syncStatus('Đang lưu…', 'w');
  let fail = '';
  try{
    for(const c of S.companies.slice()){
      const txt = JSON.stringify(c); if(txt === SYNC.last[c.id]) continue;
      const r = await syncApi('PUT', '/api/companies/' + encodeURIComponent(c.id), {version: SYNC.ver[c.id] || 0, data: c});
      if(r.status === 200){ SYNC.ver[c.id] = r.j.version; SYNC.last[c.id] = txt; continue; }
      if(r.status === 409){ await syncConflict(c, r.j.error); continue; }
      if(r.status === 401){ alert('Phiên đăng nhập đã hết. Đăng nhập lại để lưu tiếp (thay đổi chưa lưu sẽ mất).'); location.href = '/dang-nhap'; return; }
      fail = r.j.error || ('mã ' + r.status); break;
    }
    if(!fail) for(const id of Object.keys(SYNC.last)){
      if(S.companies.some(c => c.id === id)) continue;
      const r = await syncApi('DELETE', '/api/companies/' + encodeURIComponent(id));
      if(r.status === 200){ delete SYNC.last[id]; delete SYNC.ver[id]; }
      else { fail = r.j.error || ('mã ' + r.status); if(r.status === 403){ delete SYNC.last[id]; delete SYNC.ver[id]; syncReload(); } break; }
    }
    if(!fail && isAdmin()){
      const st = JSON.stringify(S.settings);
      if(st !== SYNC.setLast){
        const r = await syncApi('PUT', '/api/settings', {version: SYNC.setVer, data: S.settings});
        if(r.status === 200){ SYNC.setVer = r.j.version; SYNC.setLast = st; }
        else if(r.status === 409){ alert('Tham số luật vừa được quản trị viên khác sửa. Tải lại trang để lấy bản mới.'); SYNC.setLast = st; }
        else fail = r.j.error || ('mã ' + r.status);
      }
    }
  }catch(e){ fail = 'mất kết nối máy chủ'; }
  SYNC.busy = false;
  if(fail){ SYNC.dirty = true; syncStatus('⚠ Lỗi lưu', 'err'); toast('Chưa lưu được lên máy chủ: ' + fail + ' – sẽ thử lại'); clearTimeout(SYNC.timer); SYNC.timer = setTimeout(syncFlush, 10000); return; }
  if(SYNC.again || SYNC.dirty){ SYNC.timer = setTimeout(syncFlush, 300); return; }
  syncStatus('Đã lưu ✓', 'ok');
}

/* Xung đột: công ty vừa được người khác sửa/xóa → lấy bản trên máy chủ thay bản đang mở */
async function syncConflict(c, msg){
  const r = await syncApi('GET', '/api/companies/' + encodeURIComponent(c.id));
  const i = S.companies.findIndex(x => x.id === c.id);
  if(r.status === 200){
    alert(`${msg || 'Công ty vừa được người khác sửa'}: "${c.name}".\nPhần mềm sẽ tải bản mới nhất trên máy chủ; thay đổi vừa rồi của bạn ở công ty này chưa được lưu, hãy nhập lại.`);
    if(i >= 0) S.companies[i] = r.j.data;
    SYNC.ver[c.id] = r.j.version; SYNC.last[c.id] = JSON.stringify(r.j.data);
  } else {
    alert(`Công ty "${c.name}" đã bị xóa trên máy chủ.`);
    if(i >= 0) S.companies.splice(i, 1);
    delete SYNC.ver[c.id]; delete SYNC.last[c.id];
  }
  load2(); render();
}
/* Thao tác bị máy chủ từ chối (vd nhân viên xóa công ty) → tải lại toàn bộ */
function syncReload(){ toast('Máy chủ từ chối thao tác – tải lại dữ liệu'); setTimeout(() => location.reload(), 1200); }

/* Khôi phục file sao lưu khi có máy chủ: THÊM / THAY các công ty trong file (theo mã), không xóa công ty khác */
function syncMergeRestore(d){
  const ids = new Set(S.companies.map(c => c.id));
  const nNew = d.companies.filter(c => !ids.has(c.id)).length, nRep = d.companies.length - nNew;
  if(!confirm(`File có ${d.companies.length} công ty: ${nNew} công ty mới sẽ được thêm${nRep ? `, ${nRep} công ty trùng mã sẽ bị THAY bằng bản trong file` : ''}.\nCác công ty khác trên máy chủ giữ nguyên. Tiếp tục?`)) return false;
  d.companies.forEach(c => { const i = S.companies.findIndex(x => x.id === c.id); if(i >= 0) S.companies[i] = c; else S.companies.push(c); });
  if(d.companies[0]) S.cur = d.companies[0].id;
  return true;
}
