// Bộ xử lý HTTP: đăng nhập/đăng xuất, đổi mật khẩu, quản lý tài khoản, dữ liệu bảng lương (/api/data, /api/companies, /api/settings),
// phục vụ app (chỉ khi đã đăng nhập).
// Không dùng framework: node:http + pg.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { q } from './db.mjs';
import {
  hashPassword, verifyPassword, weakPassword, randomPassword, newId,
  createSession, getSession, dropSession, dropUserSessions, locked, noteFail, clearFails,
} from './auth.mjs';
import { loginPage, passwordPage, accountsPage, injectUser } from './pages.mjs';
import { loadAll, getCompany, saveCompany, deleteCompany, saveSettings, listBackups, getBackup, StoreError, ID_RE } from './store.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, '..', 'public');
export const APP_HTML = process.env.APP_HTML || path.join(HERE, '..', '..', 'dist', 'Bang_luong_AZ.html');
const COOKIE = 'pay_sid';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const COOKIE_SECURE = process.env.COOKIE_SECURE; // '1' luôn Secure, '0' không bao giờ, trống: theo X-Forwarded-Proto
const USERNAME_RE = /^[A-Za-z0-9._@-]{3,60}$/;
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + 'A'.repeat(86) + '==';

// ---------- tiện ích ----------
export function parseCookies(h) {
  const o = {};
  for (const part of String(h || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); if (!k || k in o) continue;
    try { o[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { o[k] = part.slice(i + 1).trim(); }
  }
  return o;
}
const clientIp = req => (TRUST_PROXY && (req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim())) || req.socket.remoteAddress || '';
const isSecure = req => COOKIE_SECURE === '1' || (COOKIE_SECURE !== '0' && TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https');
const cookieStr = (req, val, maxAge) => `${COOKIE}=${val}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isSecure(req) ? '; Secure' : ''}`;

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
};
function send(res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
  res.writeHead(status, { ...SEC_HEADERS, 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
  res.end(body);
}
const json = (res, status, obj, extra) => send(res, status, JSON.stringify(obj), 'application/json; charset=utf-8', extra);
const redirect = (res, to) => { res.writeHead(302, { ...SEC_HEADERS, Location: to, 'Cache-Control': 'no-store' }); res.end(); };

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = m => new HttpError(400, m);

const DATA_LIMIT = 30 * 1024 * 1024;   // 1 công ty (nhiều năm bảng lương) – nginx client_max_body_size phải ≥
async function readJson(req, limit = 64 * 1024) {
  if (!/^application\/json/i.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Cần Content-Type application/json');
  let n = 0; const chunks = [];
  for await (const c of req) { n += c.length; if (n > limit) throw new HttpError(413, 'Dữ liệu quá lớn'); chunks.push(c); }
  try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); return v && typeof v === 'object' ? v : {}; }
  catch { throw bad('JSON không hợp lệ'); }
}

// Trang app: đọc lại khi file đổi (deploy bản mới không cần khởi động lại máy chủ)
let appCache = { mtime: 0, html: '' };
function appHtml() {
  const st = fs.statSync(APP_HTML);
  if (st.mtimeMs !== appCache.mtime) appCache = { mtime: st.mtimeMs, html: fs.readFileSync(APP_HTML, 'utf8') };
  return appCache.html;
}

const STATIC = { '/logo.png': 'logo.png', '/favicon.png': 'favicon.png', '/favicon.ico': 'favicon.png' };

const pubUser = u => ({ id: u.id, username: u.username, name: u.name, role: u.is_owner ? 'admin' : u.role, isOwner: u.is_owner, active: u.active, mustChange: u.must_change, lastLogin: u.last_login, createdAt: u.created_at });

// ---------- API ----------
async function apiLogin(req, res) {
  const b = await readJson(req);
  const username = String(b.username || '').trim().slice(0, 60), password = String(b.password || '');
  const ip = clientIp(req);
  if (!username || !password) throw bad('Nhập tên đăng nhập và mật khẩu');
  if (locked(username, ip)) throw new HttpError(429, 'Sai mật khẩu quá nhiều lần. Thử lại sau 15 phút.');
  const { rows } = await q('SELECT * FROM users WHERE lower(username)=lower($1)', [username]);
  const u = rows[0];
  const ok = await verifyPassword(password, u ? u.password_hash : DUMMY_HASH) && !!u;
  await q('INSERT INTO login_log(username, ok, ip) VALUES($1,$2,$3)', [username, ok && u.active, ip]);
  if (!ok) { noteFail(username, ip); throw new HttpError(401, 'Sai tên đăng nhập hoặc mật khẩu'); }
  if (!u.active) throw new HttpError(403, 'Tài khoản đã bị khóa. Liên hệ quản trị viên.');
  clearFails(username);
  await q('UPDATE users SET last_login=now() WHERE id=$1', [u.id]);
  const token = await createSession(u.id, ip, req.headers['user-agent']);
  json(res, 200, { ok: true, next: u.must_change ? '/doi-mat-khau' : '/' }, { 'Set-Cookie': cookieStr(req, token, 7 * 86400) });
}

async function apiLogout(req, res, token) {
  if (token) await dropSession(token);
  json(res, 200, { ok: true }, { 'Set-Cookie': cookieStr(req, '', 0) });
}

async function apiPassword(req, res, me) {
  const b = await readJson(req);
  const { rows } = await q('SELECT password_hash FROM users WHERE id=$1', [me.id]);
  if (!rows[0] || !await verifyPassword(String(b.old || ''), rows[0].password_hash)) throw bad('Mật khẩu hiện tại không đúng');
  const pw = String(b.password || '');
  const weak = weakPassword(pw); if (weak) throw bad(weak);
  if (pw === b.old) throw bad('Mật khẩu mới phải khác mật khẩu hiện tại');
  await q('UPDATE users SET password_hash=$2, must_change=false WHERE id=$1', [me.id, await hashPassword(pw)]);
  await dropUserSessions(me.id, me.tokenHash);   // đăng xuất các máy khác
  json(res, 200, { ok: true });
}

async function apiUsersList(res) {
  const { rows } = await q('SELECT * FROM users ORDER BY is_owner DESC, role, lower(username)');
  json(res, 200, { users: rows.map(pubUser) });
}

async function apiUsersCreate(req, res) {
  const b = await readJson(req);
  const username = String(b.username || '').trim();
  if (!USERNAME_RE.test(username)) throw bad('Tên đăng nhập 3–60 ký tự: chữ không dấu, số, . _ - @');
  const role = b.role === 'admin' ? 'admin' : 'staff';
  const name = String(b.name || '').trim().slice(0, 100);
  const pw = randomPassword();
  try {
    const { rows } = await q(`INSERT INTO users(id, username, name, password_hash, role, must_change) VALUES($1,$2,$3,$4,$5,true) RETURNING *`,
      [newId(), username, name, await hashPassword(pw), role]);
    json(res, 201, { user: pubUser(rows[0]), password: pw });
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'Tên đăng nhập đã tồn tại');
    throw e;
  }
}

async function apiUsersPatch(req, res, me, id) {
  const b = await readJson(req);
  const { rows } = await q('SELECT * FROM users WHERE id=$1', [id]);
  const u = rows[0]; if (!u) throw new HttpError(404, 'Không tìm thấy tài khoản');
  const self = u.id === me.id;
  const sets = [], vals = [id]; let password;
  const set = (col, v) => { vals.push(v); sets.push(`${col}=$${vals.length}`); };
  if ('name' in b) set('name', String(b.name || '').trim().slice(0, 100));
  if ('role' in b) {
    if (self || u.is_owner) throw new HttpError(403, 'Không đổi vai trò của chính mình hoặc chủ sở hữu');
    set('role', b.role === 'admin' ? 'admin' : 'staff');
  }
  if ('active' in b) {
    if (self || u.is_owner) throw new HttpError(403, 'Không khóa chính mình hoặc chủ sở hữu');
    set('active', !!b.active);
  }
  if (b.resetPassword) {
    if (u.is_owner && !self) throw new HttpError(403, 'Không đặt lại mật khẩu của chủ sở hữu');
    password = randomPassword();
    set('password_hash', await hashPassword(password)); set('must_change', true);
  }
  if (!sets.length) throw bad('Không có gì để thay đổi');
  const r = await q(`UPDATE users SET ${sets.join(', ')} WHERE id=$1 RETURNING *`, vals);
  // Khóa, đổi vai trò, đặt lại mật khẩu → đăng xuất người đó (vai trò mới có hiệu lực ngay khi đăng nhập lại)
  if ('active' in b || 'role' in b || b.resetPassword) await dropUserSessions(id, self ? me.tokenHash : '');
  json(res, 200, { user: pubUser(r.rows[0]), ...(password ? { password } : {}) });
}

// ---------- dữ liệu bảng lương ----------
const sendRaw = (res, status, text) => send(res, status, text, 'application/json; charset=utf-8');
async function apiData(req, res, me, p, m) {
  if (p === '/api/data' && m === 'GET') return sendRaw(res, 200, await loadAll());
  if (p === '/api/settings' && m === 'PUT') {
    if (me.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên được sửa tham số luật');
    const b = await readJson(req);
    return json(res, 200, { version: await saveSettings(+b.version || 0, b.data, me.id) });
  }
  if (p === '/api/backups' || p.startsWith('/api/backups/')) {
    if (me.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên được xem bản sao');
    if (m !== 'GET') throw new HttpError(405, 'Method not allowed');
    if (p === '/api/backups') return json(res, 200, { backups: await listBackups() });
    const bm = p.match(/^\/api\/backups\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/);
    if (!bm) throw new HttpError(404, 'Không có API này');
    const t = await getBackup(bm[1], bm[2]);
    return t ? sendRaw(res, 200, t) : json(res, 404, { error: 'Không có bản sao này' });
  }
  const mm = p.match(/^\/api\/companies\/([^/]+)$/);
  if (!mm || !ID_RE.test(mm[1])) throw new HttpError(404, 'Không có API này');
  const id = mm[1];
  if (m === 'GET') { const t = await getCompany(id); return t ? sendRaw(res, 200, t) : json(res, 404, { error: 'Không có công ty này' }); }
  if (m === 'PUT') { const b = await readJson(req, DATA_LIMIT); return json(res, 200, { version: await saveCompany(id, +b.version || 0, b.data, me.id) }); }
  if (m === 'DELETE') {
    if (me.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên được xóa công ty');
    return json(res, 200, { deleted: await deleteCompany(id) });
  }
  throw new HttpError(405, 'Method not allowed');
}

// ---------- định tuyến ----------
export async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname, m = req.method;
  try {
    if (p === '/health') return send(res, 200, 'ok\n', 'text/plain');
    if (m === 'GET' && STATIC[p]) {
      return fs.readFile(path.join(PUBLIC, STATIC[p]), (e, buf) => e ? send(res, 404, 'Not found', 'text/plain')
        : send(res, 200, buf, 'image/png', { 'Cache-Control': 'public, max-age=86400' }));
    }

    const token = parseCookies(req.headers.cookie)[COOKIE];
    const me = token ? await getSession(token) : null;

    if (p.startsWith('/api/')) {
      if (m !== 'GET' && req.headers['x-pay'] !== '1') throw new HttpError(403, 'Thiếu header X-PAY');
      if (p === '/api/login' && m === 'POST') return await apiLogin(req, res);
      if (p === '/api/logout' && m === 'POST') return await apiLogout(req, res, token);
      if (!me) throw new HttpError(401, 'Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
      if (p === '/api/me' && m === 'GET') return json(res, 200, { user: { id: me.id, username: me.username, name: me.name, role: me.role, mustChange: me.mustChange } });
      if (p === '/api/password' && m === 'POST') return await apiPassword(req, res, me);
      if (me.mustChange) throw new HttpError(403, 'Cần đổi mật khẩu trước');
      if (p === '/api/data' || p === '/api/settings' || p.startsWith('/api/companies/') || p === '/api/backups' || p.startsWith('/api/backups/')) return await apiData(req, res, me, p, m);
      if (p.startsWith('/api/users')) {
        if (me.role !== 'admin') throw new HttpError(403, 'Chỉ quản trị viên');
        if (p === '/api/users' && m === 'GET') return await apiUsersList(res);
        if (p === '/api/users' && m === 'POST') return await apiUsersCreate(req, res);
        const mm = p.match(/^\/api\/users\/([\w-]{1,40})$/);
        if (mm && m === 'PATCH') return await apiUsersPatch(req, res, me, mm[1]);
      }
      throw new HttpError(404, 'Không có API này');
    }

    if (m !== 'GET' && m !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    if (p === '/dang-nhap') return me && !me.mustChange ? redirect(res, '/') : send(res, 200, loginPage());
    if (!me) return redirect(res, '/dang-nhap');
    if (p === '/doi-mat-khau') return send(res, 200, passwordPage(me));
    if (me.mustChange) return redirect(res, '/doi-mat-khau');
    if (p === '/tai-khoan') return me.role === 'admin' ? send(res, 200, accountsPage(me)) : redirect(res, '/');
    if (p === '/' || p === '/index.html' || p === '/Bang_luong_AZ.html') return send(res, 200, injectUser(appHtml(), me));
    return send(res, 404, 'Không tìm thấy trang', 'text/plain; charset=utf-8');
  } catch (e) {
    if (e instanceof StoreError) return json(res, e.status, { error: e.message, ...(e.extra || {}) });
    if (e instanceof HttpError) {
      return p.startsWith('/api/') ? json(res, e.status, { error: e.message }) : send(res, e.status, e.message, 'text/plain; charset=utf-8');
    }
    console.error(new Date().toISOString(), m, p, e);
    return p.startsWith('/api/') ? json(res, 500, { error: 'Lỗi máy chủ' }) : send(res, 500, 'Lỗi máy chủ', 'text/plain; charset=utf-8');
  }
}
