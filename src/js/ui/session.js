/* ui/session.js
 * Người dùng đăng nhập (khi chạy sau máy chủ server/): máy chủ chèn window.__PAY = {id, username, name, role}.
 * Không có máy chủ (mở file trực tiếp, npm run serve, test) → không có phiên, coi như quản trị (dùng đủ chức năng).
 * Vai trò: 'admin' (quản trị) | 'staff' (nhân viên: không sửa tham số luật, không xóa công ty / xóa toàn bộ dữ liệu).
 * Phân quyền ở đây chỉ là giao diện; chặn truy cập thật do máy chủ đảm nhận (không đăng nhập thì không tải được app).
 * Phụ thuộc: core/utils ($, esc)
 */
const ADMIN_TABS = ['settings'];
function sessUser(){ return (typeof window !== 'undefined' && window.__PAY) || null; }
function isAdmin(){ const u = sessUser(); return !u || u.role === 'admin'; }
function needAdmin(){ if(isAdmin()) return true; toast('Chỉ quản trị viên được làm thao tác này'); return false; }
/* Góc trên bên phải: người đang đăng nhập + Tài khoản / Đổi mật khẩu / Đăng xuất. Không có máy chủ: báo đang chạy trên máy (không đăng nhập). */
function renderUserBar(){
  const u = sessUser(), el = $('#userBar'); if(!el) return;
  if(!u){ el.innerHTML = '<span class="uav">Q</span><span class="uinfo"><span class="uname">Quản trị</span><span class="urole">Chạy trên máy, không đăng nhập</span></span>'; el.hidden = false; return; }
  const nm = u.name || u.username;
  el.innerHTML = `<span class="uav">${esc(String(nm).trim().split(/\s+/).pop()[0]||'?').toUpperCase()}</span>`
    + `<span class="uinfo"><span class="uname" title="Tên đăng nhập: ${esc(u.username)}">${esc(nm)}</span><span class="urole">${u.role==='admin'?'Quản trị':'Nhân viên'} · ${esc(u.username)}</span></span>`
    + (u.role==='admin' ? '<a class="hbtn" href="/tai-khoan">Tài khoản</a>' : '')
    + '<a class="hbtn" href="/doi-mat-khau">Đổi mật khẩu</a><button class="hbtn" onclick="logout()">Đăng xuất</button>';
  el.hidden = false;
}
function logout(){
  fetch('/api/logout', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json','X-PAY':'1'}, body:'{}'})
    .catch(()=>{}).then(() => { location.href = '/dang-nhap'; });
}
