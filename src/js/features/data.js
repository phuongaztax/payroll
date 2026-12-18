/* features/data.js
 * Tab Dữ liệu: sao lưu, khôi phục, công ty mẫu, xóa toàn bộ.
 * Có máy chủ (SYNC.on): dữ liệu lưu trên máy chủ, khôi phục = thêm/thay công ty trong file, không có "xóa toàn bộ".
 * Bản sao hằng ngày trên máy chủ (quản trị): openBackups / restoreBackup qua GET /api/backups.
 * Phụ thuộc: core/state, features/samples (pickSample), ui/sync (SYNC, syncMergeRestore)
 */
/* ================= TAB DỮ LIỆU ================= */
function vData(v){
  v.innerHTML = `<div class="card"><h3>Sao lưu & khôi phục</h3>
    <p class="note">${SYNC.on ? 'Dữ liệu được lưu trên <b>máy chủ</b> (tự lưu sau mỗi thay đổi, trạng thái ở góc trên bên phải), mọi máy đăng nhập đều dùng chung. Máy chủ tự giữ bản sao từng công ty mỗi ngày (30 ngày). Khôi phục từ file sẽ <b>thêm hoặc thay</b> các công ty có trong file, không xóa công ty khác.' : 'Dữ liệu được lưu ngay trên trình duyệt của máy này. Hãy sao lưu định kỳ ra file để không mất dữ liệu khi xóa lịch sử trình duyệt hoặc chuyển sang máy khác.'}</p>
    <div class="bar"><button class="btn pri" onclick="backup()">Tải file sao lưu (.json)</button>
    <label class="btn">Khôi phục từ file<input type="file" accept=".json" style="display:none" onchange="restore(this)"></label>
    <button class="btn" onclick="addSample()">Thêm công ty mẫu để dùng thử</button>${isAdmin() && !SYNC.on?`
    <button class="btn red" onclick="wipe()">Xóa toàn bộ dữ liệu</button>`:''}</div></div>${SYNC.on && isAdmin() ? `
    <div class="card"><h3>Bản sao hằng ngày trên máy chủ</h3>
    <p class="note">Trước lần sửa (hoặc xóa) đầu tiên mỗi ngày, máy chủ tự giữ bản của công ty đó trong 30 ngày. Lấy lại bản cũ khi nhập nhầm, hoặc khôi phục công ty đã xóa. Chỉ quản trị viên dùng được.</p>
    <div class="bar"><button class="btn" onclick="openBackups()">Xem và lấy lại bản sao…</button></div></div>` : ''}
    <div class="card"><h3>Hướng dẫn nhanh</h3><ol class="note" style="font-size:13px">
    <li><b>Thiết lập công ty</b>: nhập tên, MST, vùng, ngày công chuẩn; khai danh mục phụ cấp (tính BH hay không, miễn thuế hay không) và đơn giá sản phẩm.</li>
    <li><b>Nhân viên</b>: thêm tay hoặc nhập từ Excel. Chọn loại HĐ (tự quyết định BH và cách tính thuế), hình thức lương, NPT, làm nhiều nơi, cam kết 08…</li>
    <li><b>Chấm công</b> (không bắt buộc): bấm ô theo ngày rồi "Chuyển sang bảng lương".</li>
    <li><b>Bảng lương</b>: chọn kỳ ở góc trên, lập bảng, nhập tăng ca, sản phẩm, doanh số, KPI, thưởng, tạm ứng. Kiểm tra xong bấm "Chốt".</li>
    <li><b>Phiếu lương</b>, <b>Báo cáo</b>: in phiếu, xuất Excel bảng lương + bảo hiểm, tổng hợp thuế quý và dữ liệu quyết toán TNCN cả năm.</li></ol></div>`;
}
function backup(){
  const blob = new Blob([JSON.stringify(S, null, 1)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Sao_luu_Bang_luong_AZ_'+new Date().toISOString().slice(0,10)+'.json'; a.click();
}
function restore(inp){
  const f = inp.files[0]; if(!f) return; const rd = new FileReader();
  rd.onload = e => { try{ const d = JSON.parse(e.target.result); if(!d.companies) throw 0;
    if(SYNC.on){ if(!syncMergeRestore(d)) return; S.tab = 'payroll'; load2(); render(); toast('Đã nạp ' + d.companies.length + ' công ty – đang lưu lên máy chủ'); return; }
    if(!confirm('Thay toàn bộ dữ liệu hiện tại bằng file sao lưu?')) return; S = d; load2(); render(); toast('Đã khôi phục'); }catch(x){ alert('File không hợp lệ'); } };
  rd.readAsText(f);
}
function addSample(){ pickSample(); }   // chọn loại hình DN mẫu (features/samples.js)
function wipe(){ if(!needAdmin()) return; if(SYNC.on){ alert('Đang dùng dữ liệu trên máy chủ: xóa từng công ty ở Danh sách khách hàng.'); return; } if(prompt('Gõ XOA để xóa toàn bộ dữ liệu')!=='XOA') return; S = {settings:defSettings(), companies:[], cur:null, per:S.per, tab:'company'}; render(); }
/* Bản sao hằng ngày trên máy chủ (quản trị): danh sách → lấy lại 1 công ty (thay bản hiện tại hoặc thêm lại công ty đã xóa) */
function openBackups(){
  openModal('<h2>Bản sao hằng ngày trên máy chủ</h2><p>Đang tải…</p>');
  syncApi('GET', '/api/backups').then(({status, j}) => {
    if(status !== 200){ $('#mbox').innerHTML = `<h2>Bản sao hằng ngày</h2><p>Không tải được (${esc(j.error || status)}).</p><div class="bar"><button class="btn" onclick="closeModal()">Đóng</button></div>`; return; }
    const list = j.backups || [];
    $('#mbox').innerHTML = `<h2>Bản sao hằng ngày trên máy chủ</h2>
      <p class="note">Mỗi dòng là bản của công ty <b>trước lần sửa đầu tiên</b> trong ngày đó. Bấm <b>Lấy lại</b>: bản hiện tại của công ty được thay bằng bản sao (bản hiện tại vẫn được máy chủ giữ thành bản sao hôm nay).</p>
      <div class="bar"><input id="bkQ" type="search" placeholder="Lọc theo tên công ty" class="cliq"></div>
      ${list.length ? `<div class="tw" style="max-height:55vh"><table><thead><tr><th>Ngày</th><th>Công ty</th><th>Tình trạng</th><th>Dung lượng</th><th></th></tr></thead><tbody>
      ${list.map(b => `<tr data-q="${esc(nz(b.name))}"><td>${b.day.split('-').reverse().join('/')}</td><td>${esc(b.name)}</td><td>${b.gone ? '<span class="tag red">Đã xóa</span>' : b.deleted ? '<span class="tag w">Bản lúc xóa</span>' : 'Đang dùng'}</td><td class="n">${Math.max(1, Math.round(b.size/1024))} KB</td>
        <td><button class="btn sm" onclick="restoreBackup('${esc(b.id)}','${b.day}')">Lấy lại</button></td></tr>`).join('')}</tbody></table></div>` : '<p>Chưa có bản sao nào.</p>'}
      <div class="bar" style="justify-content:flex-end"><button class="btn" onclick="closeModal()">Đóng</button></div>`;
    const q = $('#bkQ'); if(q) q.addEventListener('input', () => { const k = nz(q.value); $('#mbox').querySelectorAll('tr[data-q]').forEach(tr => tr.style.display = !k || tr.dataset.q.includes(k) ? '' : 'none'); });
  });
}
function restoreBackup(id, day){
  syncApi('GET', '/api/backups/' + encodeURIComponent(id) + '/' + day).then(({status, j}) => {
    if(status !== 200 || !j || j.id !== id){ alert('Không lấy được bản sao: ' + ((j && j.error) || status)); return; }
    const cur = S.companies.find(c => c.id === id);
    if(!confirm(`${cur ? 'Thay dữ liệu hiện tại của' : 'Khôi phục công ty đã xóa'} "${j.name}" bằng bản sao ngày ${day.split('-').reverse().join('/')}?`)) return;
    const i = S.companies.findIndex(c => c.id === id); if(i >= 0) S.companies[i] = j; else S.companies.push(j);
    S.cur = id; S.tab = 'payroll'; closeModal(); load2(); render(); toast('Đã lấy lại bản sao – đang lưu lên máy chủ');
  });
}
