// Các trang HTML của máy chủ: đăng nhập, đổi mật khẩu, quản lý tài khoản (chỉ quản trị).
// Trang tự chứa (CSS + JS nội tuyến), gọi API JSON kèm header X-PAY (chống CSRF).

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
:root{--g1:#ea580c;--g2:#f59e0b;--navy:#0b3a8f;--bg:#fff4e8;--line:#f3dcc6;--tx:#1f2937;--mu:#6b5e53;--red:#b91c1c}
*{box-sizing:border-box}
body{margin:0;font-family:"Segoe UI",Roboto,Arial,sans-serif;font-size:14px;color:var(--tx);background:var(--bg)}
header{background:linear-gradient(120deg,var(--g2),var(--g1));color:#fff;padding:12px 18px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
header img{height:40px;display:block}
header a{color:#fff;font-weight:600;text-decoration:none;border:1px solid rgba(255,255,255,.6);border-radius:6px;padding:6px 10px;background:rgba(255,255,255,.15)}
main{padding:18px;max-width:980px;margin:0 auto}
.box{background:#fff;border:1px solid var(--line);border-radius:10px;padding:22px;margin:30px auto;max-width:400px;box-shadow:0 4px 18px rgba(234,88,12,.08)}
.card{background:#fff;border:1px solid var(--line);border-radius:10px;padding:16px;margin-bottom:14px}
h2{margin:0 0 14px;color:var(--navy);font-size:20px}
h3{margin:0 0 10px;color:var(--navy)}
label{display:block;margin-bottom:12px;font-size:13px;color:var(--mu)}
input,select{display:block;width:100%;margin-top:4px;border:1px solid var(--line);border-radius:6px;padding:9px 10px;font-size:14px}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}.row label{flex:1;min-width:150px}
button{border:0;border-radius:6px;padding:9px 14px;font-size:14px;font-weight:600;cursor:pointer;background:#fff;border:1px solid var(--line);color:var(--tx)}
button.pri{background:linear-gradient(120deg,var(--g2),var(--g1));color:#fff;border:0}
button.red{color:var(--red)}
button:disabled{opacity:.6;cursor:wait}
.full{width:100%}
.msg{min-height:20px;margin:10px 0 0;font-size:13px}.msg.err{color:var(--red)}.msg.ok{color:#15803d}
.note{color:var(--mu);font-size:12px}
table{width:100%;border-collapse:collapse}th,td{padding:8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}
th{font-size:12px;color:var(--mu);font-weight:600}
td .acts{display:flex;gap:6px;flex-wrap:wrap}td .acts button{padding:5px 9px;font-size:12px}
.tag{font-size:11px;border-radius:10px;padding:2px 8px;background:#f1f5f9}.tag.ad{background:#ffedd5;color:#c2410c}.tag.off{background:#fee2e2;color:var(--red)}
.pw{font-family:Consolas,monospace;font-size:16px;background:#fff7ed;border:1px dashed var(--g1);padding:8px 12px;border-radius:6px;display:inline-block;user-select:all}
`;

// Hàm gọi API dùng chung trong các trang
const JS_API = `
async function api(method, url, body){
  const r = await fetch(url, {method, credentials:'same-origin', headers:{'Content-Type':'application/json','X-PAY':'1'}, body: body ? JSON.stringify(body) : undefined});
  let j = {}; try { j = await r.json(); } catch(e){}
  if(!r.ok) throw new Error(j.error || ('Lỗi ' + r.status));
  return j;
}
function msg(t, ok){ const m = document.getElementById('msg'); m.textContent = t || ''; m.className = 'msg ' + (ok ? 'ok' : 'err'); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
`;

function layout(title, body, { back = false, script = '' } = {}) {
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} – Bảng Lương AZ</title><link rel="icon" type="image/png" href="/favicon.png"><meta name="robots" content="noindex"><style>${CSS}</style></head>
<body><header><img src="/logo.png" alt="Payroll – ketoan.net.vn">${back ? '<a href="/">← Về bảng lương</a>' : ''}</header>
<main>${body}</main><script>${JS_API}${script}</script></body></html>`;
}

export function loginPage() {
  return layout('Đăng nhập', `<form class="box" id="f" autocomplete="on">
  <h2>Đăng nhập</h2>
  <label>Tên đăng nhập<input name="username" autocomplete="username" required autofocus></label>
  <label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label>
  <button class="pri full" id="b">Đăng nhập</button>
  <p class="msg" id="msg"></p>
  <p class="note">Quên mật khẩu: liên hệ quản trị viên để đặt lại.</p></form>`, {
    script: `
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = document.getElementById('b'); b.disabled = true; msg('');
  try { const j = await api('POST', '/api/login', {username: f.username.value.trim(), password: f.password.value}); location.href = j.next || '/'; }
  catch(err){ msg(err.message); b.disabled = false; f.password.select(); }
});` });
}

export function passwordPage(user) {
  const forced = user.mustChange;
  return layout('Đổi mật khẩu', `<form class="box" id="f">
  <h2>Đổi mật khẩu</h2>
  ${forced ? '<p class="msg err">Bạn cần đặt mật khẩu mới trước khi dùng phần mềm.</p>' : ''}
  <p class="note">Tài khoản: <b>${esc(user.username)}</b></p>
  <label>Mật khẩu hiện tại<input name="old" type="password" autocomplete="current-password" required></label>
  <label>Mật khẩu mới (≥ 8 ký tự, có chữ và số)<input name="pw" type="password" autocomplete="new-password" required minlength="8"></label>
  <label>Nhập lại mật khẩu mới<input name="pw2" type="password" autocomplete="new-password" required></label>
  <button class="pri full" id="b">Lưu mật khẩu mới</button>
  <p class="msg" id="msg"></p></form>`, {
    back: !forced,
    script: `
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = document.getElementById('b');
  if(f.pw.value !== f.pw2.value) return msg('Hai lần nhập mật khẩu mới không khớp');
  b.disabled = true; msg('');
  try { await api('POST', '/api/password', {old: f.old.value, password: f.pw.value}); msg('Đã đổi mật khẩu. Đang chuyển về bảng lương…', true); setTimeout(() => location.href = '/', 900); }
  catch(err){ msg(err.message); b.disabled = false; }
});` });
}

export function accountsPage(me) {
  return layout('Tài khoản', `
  <div class="card"><h3>Thêm tài khoản</h3>
    <form id="f" class="row">
      <label>Tên đăng nhập<input name="username" required pattern="[A-Za-z0-9._@\\-]{3,60}" title="3–60 ký tự: chữ không dấu, số, . _ - @"></label>
      <label>Họ tên<input name="name"></label>
      <label style="max-width:170px">Vai trò<select name="role"><option value="staff">Nhân viên</option><option value="admin">Quản trị</option></select></label>
      <button class="pri">+ Thêm</button>
    </form>
    <p class="note">Mật khẩu tạm được tạo tự động và chỉ hiện một lần. Người dùng phải đổi mật khẩu ở lần đăng nhập đầu.
    <b>Nhân viên</b>: dùng đủ bảng lương, không sửa tham số luật, không xóa công ty / xóa toàn bộ dữ liệu. <b>Quản trị</b>: thêm quản lý tài khoản.</p>
    <p class="msg" id="msg"></p><div id="pwOut"></div>
  </div>
  <div class="card"><h3>Danh sách tài khoản</h3><div id="list">Đang tải…</div></div>`, {
    back: true,
    script: `
const ME = ${JSON.stringify(me.id).replace(/</g, '\\u003c')};
const fmt = d => d ? new Date(d).toLocaleString('vi-VN') : '—';
function showPw(u, pw){ document.getElementById('pwOut').innerHTML = 'Mật khẩu tạm của <b>' + esc(u) + '</b>: <span class="pw">' + esc(pw) + '</span> <span class="note">(sao chép gửi cho người dùng, sẽ không hiện lại)</span>'; }
async function load(){
  const el = document.getElementById('list');
  try {
    const {users} = await api('GET', '/api/users');
    el.innerHTML = '<table><thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Lần đăng nhập cuối</th><th></th></tr></thead><tbody>' + users.map(u => {
      const self = u.id === ME, fixed = self || u.isOwner;
      return '<tr data-id="' + esc(u.id) + '"><td><b>' + esc(u.name || u.username) + '</b><div class="note">' + esc(u.username) + (u.isOwner ? ' · chủ sở hữu' : '') + (self ? ' · bạn' : '') + '</div></td>'
        + '<td><span class="tag ' + (u.role === 'admin' ? 'ad' : '') + '">' + (u.role === 'admin' ? 'Quản trị' : 'Nhân viên') + '</span>' + (u.active ? '' : ' <span class="tag off">Đã khóa</span>') + (u.mustChange ? ' <span class="tag">Chờ đổi MK</span>' : '') + '</td>'
        + '<td>' + fmt(u.lastLogin) + '</td><td><div class="acts">'
        + '<button data-a="name">Sửa tên</button>'
        + (fixed ? '' : '<button data-a="role">' + (u.role === 'admin' ? '→ Nhân viên' : '→ Quản trị') + '</button>')
        + (u.isOwner ? '' : '<button data-a="reset">Đặt lại MK</button>')
        + (fixed ? '' : '<button data-a="active" class="' + (u.active ? 'red' : '') + '">' + (u.active ? 'Khóa' : 'Mở khóa') + '</button>')
        + '</div></td></tr>';
    }).join('') + '</tbody></table>';
    el._users = users;
  } catch(err){ el.textContent = err.message; }
}
document.getElementById('list').addEventListener('click', async e => {
  const a = e.target.dataset.a; if(!a) return;
  const id = e.target.closest('tr').dataset.id, u = document.getElementById('list')._users.find(x => x.id === id); msg('');
  try {
    if(a === 'name'){ const n = prompt('Họ tên', u.name); if(n == null) return; await api('PATCH', '/api/users/' + id, {name: n}); }
    if(a === 'role'){ await api('PATCH', '/api/users/' + id, {role: u.role === 'admin' ? 'staff' : 'admin'}); }
    if(a === 'active'){ if(u.active && !confirm('Khóa tài khoản ' + u.username + '? Người này bị đăng xuất ngay.')) return; await api('PATCH', '/api/users/' + id, {active: !u.active}); }
    if(a === 'reset'){ if(!confirm('Đặt lại mật khẩu cho ' + u.username + '? Mật khẩu cũ hết hiệu lực ngay.')) return; const j = await api('PATCH', '/api/users/' + id, {resetPassword: true}); showPw(u.username, j.password); }
    msg('Đã lưu', true); load();
  } catch(err){ msg(err.message); }
});
document.getElementById('f').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target; msg('');
  try { const j = await api('POST', '/api/users', {username: f.username.value.trim(), name: f.name.value.trim(), role: f.role.value}); showPw(j.user.username, j.password); f.reset(); msg('Đã thêm tài khoản', true); load(); }
  catch(err){ msg(err.message); }
});
load();` });
}

// Chèn thông tin người dùng vào trang app (ui/session.js đọc window.__PAY). Đặt ngay sau <head> để có trước mọi script của app.
export function injectUser(html, user) {
  const data = JSON.stringify({ id: user.id, username: user.username, name: user.name, role: user.role })
    .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const tag = `<script>window.__PAY=${data};</script>`;
  const i = html.search(/<head[^>]*>/i);
  if (i < 0) return tag + html;
  const j = html.indexOf('>', i) + 1;
  return html.slice(0, j) + tag + html.slice(j);
}
