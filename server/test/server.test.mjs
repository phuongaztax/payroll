// Test máy chủ: node --test test/   (trong thư mục server/)
// Phần thuần luôn chạy. Phần luồng HTTP đầy đủ cần PostgreSQL TRỐNG dành cho test: TEST_DATABASE_URL=postgresql://... (sẽ bị xóa bảng!)
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DB = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = DB || 'postgresql://khong-dung@127.0.0.1:1/khong-dung';   // pool lười: không kết nối nếu không query
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pay-'));
process.env.APP_HTML = path.join(tmp, 'app.html');
fs.writeFileSync(process.env.APP_HTML, '<!DOCTYPE html><html><head><meta charset="utf-8"><title>App</title></head><body>APP<script>/*app*/</script></body></html>');

const auth = await import('../src/auth.mjs');
const pages = await import('../src/pages.mjs');
const app = await import('../src/app.mjs');
const db = await import('../src/db.mjs');

describe('thuần', () => {
  test('băm và kiểm mật khẩu', async () => {
    const h = await auth.hashPassword('MatKhau123');
    assert.match(h, /^scrypt\$16384\$8\$1\$/);
    assert.equal(await auth.verifyPassword('MatKhau123', h), true);
    assert.equal(await auth.verifyPassword('MatKhau124', h), false);
    assert.equal(await auth.verifyPassword('x', 'rac'), false);
    assert.notEqual(await auth.hashPassword('MatKhau123'), h);   // muối ngẫu nhiên
  });
  test('độ mạnh mật khẩu', () => {
    assert.ok(auth.weakPassword('abc12'));
    assert.ok(auth.weakPassword('abcdefgh'));
    assert.ok(auth.weakPassword('12345678'));
    assert.equal(auth.weakPassword('Lương2026'), null);
    assert.equal(auth.weakPassword(auth.randomPassword()), null);
  });
  test('chặn dò mật khẩu sau 5 lần sai', () => {
    for (let i = 0; i < 4; i++) auth.noteFail('Do', '1.1.1.1');
    assert.equal(auth.locked('do', '2.2.2.2'), false);
    auth.noteFail('do', '1.1.1.1');
    assert.equal(auth.locked('DO', '2.2.2.2'), true);
    auth.clearFails('do');
    assert.equal(auth.locked('do', '2.2.2.2'), false);
  });
  test('đọc cookie', () => {
    assert.deepEqual(app.parseCookies('a=1; pay_sid=xy%2Fz; b'), { a: '1', pay_sid: 'xy/z' });
    assert.deepEqual(app.parseCookies(''), {});
  });
  test('chèn người dùng vào app, không thoát được khỏi <script>', () => {
    const out = pages.injectUser('<html><head lang="vi"><title>x</title></head></html>',
      { id: 'u1', username: 'a', name: '</script><script>alert(1)</script>', role: 'staff', tokenHash: 'BI-MAT' });
    assert.ok(out.startsWith('<html><head lang="vi"><script>window.__PAY='));
    assert.equal(out.match(/<\/script>/g).length, 1);
    assert.ok(!out.includes('BI-MAT'));
    const data = JSON.parse(out.match(/window.__PAY=(.*?);<\/script>/)[1]);
    assert.equal(data.name, '</script><script>alert(1)</script>');
  });
  test('trang HTML escape tên người dùng', () => {
    const h = pages.passwordPage({ username: '<b>x</b>', mustChange: true });
    assert.ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && !h.includes('<b><b>x'));
  });
});

describe('luồng HTTP (cần TEST_DATABASE_URL)', { skip: !DB && 'chưa đặt TEST_DATABASE_URL' }, () => {
  let base, srv;
  const jar = {};
  async function call(who, method, url, body, headers = {}) {
    const h = { ...headers };
    if (jar[who]) h.Cookie = jar[who];
    if (body !== undefined) { h['Content-Type'] = 'application/json'; h['X-PAY'] = '1'; }
    const r = await fetch(base + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    const sc = r.headers.get('set-cookie'); if (sc) jar[who] = sc.split(';')[0];
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch {}
    return { status: r.status, loc: r.headers.get('location'), text: t, json: j };
  }
  before(async () => {
    await db.q('DROP TABLE IF EXISTS login_log, sessions, users, companies, company_backups, app_state CASCADE');
    await db.migrate();
    await db.q(`INSERT INTO users(id, username, name, password_hash, role, is_owner) VALUES('u_owner','chu','Chủ',$1,'admin',true)`, [await auth.hashPassword('ChuSoHuu123')]);
    srv = http.createServer(app.handle).listen(0, '127.0.0.1');
    await new Promise(r => srv.once('listening', r));
    base = 'http://127.0.0.1:' + srv.address().port;
  });
  after(async () => { srv?.close(); await db.pool.end(); });

  test('chưa đăng nhập → về trang đăng nhập; API báo 401', async () => {
    assert.equal((await call('x', 'GET', '/')).loc, '/dang-nhap');
    assert.equal((await call('x', 'GET', '/tai-khoan')).loc, '/dang-nhap');
    assert.equal((await call('x', 'GET', '/api/users')).status, 401);
    assert.equal((await call('x', 'GET', '/dang-nhap')).status, 200);
    assert.equal((await call('x', 'GET', '/health')).text, 'ok\n');
  });
  test('POST thiếu X-PAY bị chặn (CSRF)', async () => {
    const r = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"username":"chu","password":"ChuSoHuu123"}' });
    assert.equal(r.status, 403);
  });
  test('sai mật khẩu', async () => {
    const r = await call('x', 'POST', '/api/login', { username: 'chu', password: 'sai' });
    assert.equal(r.status, 401);
    assert.equal(jar.x, undefined);
  });
  let staffPw;
  test('chủ sở hữu đăng nhập, mở app có window.__PAY, tạo nhân viên', async () => {
    const r = await call('chu', 'POST', '/api/login', { username: 'CHU', password: 'ChuSoHuu123' });
    assert.equal(r.status, 200); assert.equal(r.json.next, '/');
    const a = await call('chu', 'GET', '/');
    assert.equal(a.status, 200);
    assert.match(a.text, /window\.__PAY=\{"id":"u_owner","username":"chu","name":"Chủ","role":"admin"\}/);
    assert.equal((await call('chu', 'GET', '/tai-khoan')).status, 200);
    const c = await call('chu', 'POST', '/api/users', { username: 'nv1', name: 'Nhân viên 1', role: 'staff' });
    assert.equal(c.status, 201); staffPw = c.json.password;
    assert.equal(auth.weakPassword(staffPw), null);
    assert.equal((await call('chu', 'POST', '/api/users', { username: 'NV1' })).status, 409);
    assert.equal((await call('chu', 'POST', '/api/users', { username: 'a b' })).status, 400);
  });
  test('nhân viên phải đổi mật khẩu lần đầu, không vào được quản lý tài khoản', async () => {
    const r = await call('nv', 'POST', '/api/login', { username: 'nv1', password: staffPw });
    assert.equal(r.json.next, '/doi-mat-khau');
    assert.equal((await call('nv', 'GET', '/')).loc, '/doi-mat-khau');
    assert.equal((await call('nv', 'POST', '/api/password', { old: staffPw, password: 'yeu' })).status, 400);
    assert.equal((await call('nv', 'POST', '/api/password', { old: 'sai', password: 'NhanVien2026' })).status, 400);
    assert.equal((await call('nv', 'POST', '/api/password', { old: staffPw, password: 'NhanVien2026' })).status, 200);
    const a = await call('nv', 'GET', '/');
    assert.match(a.text, /"role":"staff"/);
    assert.equal((await call('nv', 'GET', '/tai-khoan')).loc, '/');
    assert.equal((await call('nv', 'GET', '/api/users')).status, 403);
  });
  test('quản trị khóa nhân viên → nhân viên bị đăng xuất, không đăng nhập lại được', async () => {
    const { json: { users } } = await call('chu', 'GET', '/api/users');
    const nv = users.find(u => u.username === 'nv1');
    assert.equal((await call('chu', 'PATCH', '/api/users/' + nv.id, { active: false })).status, 200);
    assert.equal((await call('nv', 'GET', '/')).loc, '/dang-nhap');
    assert.equal((await call('nv2', 'POST', '/api/login', { username: 'nv1', password: 'NhanVien2026' })).status, 403);
    assert.equal((await call('chu', 'PATCH', '/api/users/u_owner', { active: false })).status, 403);
    assert.equal((await call('chu', 'PATCH', '/api/users/u_owner', { role: 'staff' })).status, 403);
    const rs = await call('chu', 'PATCH', '/api/users/' + nv.id, { active: true, resetPassword: true });
    assert.ok(rs.json.password);
    assert.equal((await call('nv3', 'POST', '/api/login', { username: 'nv1', password: rs.json.password })).json.next, '/doi-mat-khau');
  });
  test('dữ liệu bảng lương: tạo, sửa theo phiên bản, xung đột, xóa (chỉ quản trị), bản sao hằng ngày', async () => {
    const co = (n, extra = {}) => ({ id: 'cty1', name: 'Công ty ' + n, mst: '0317329097', employees: [], payrolls: {}, ...extra });
    let r = await call('chu', 'GET', '/api/data');
    assert.equal(r.status, 200); assert.deepEqual(r.json, { settings: null, companies: [] });
    assert.equal((await call('x', 'GET', '/api/data')).status, 401);
    // tạo mới (version 0), lớn hơn 64KB vẫn nhận
    const big = co('A', { employees: Array.from({ length: 800 }, (_, i) => ({ id: 'e' + i, name: 'Nhân viên số ' + i, note: 'x'.repeat(100) })) });
    r = await call('chu', 'PUT', '/api/companies/cty1', { version: 0, data: big });
    assert.equal(r.status, 200); assert.equal(r.json.version, 1);
    assert.equal((await call('chu', 'PUT', '/api/companies/cty1', { version: 0, data: co('A') })).status, 409);
    assert.equal((await call('chu', 'PUT', '/api/companies/cty1', { version: 1, data: { ...co('A'), id: 'khac' } })).status, 400);
    assert.equal((await call('chu', 'PUT', '/api/companies/cty1', { version: 1, data: { id: 'cty1' } })).status, 400);
    // sửa đúng phiên bản → 2; phiên bản cũ → 409 kèm phiên bản hiện tại
    r = await call('chu', 'PUT', '/api/companies/cty1', { version: 1, data: co('B') });
    assert.equal(r.json.version, 2);
    r = await call('chu', 'PUT', '/api/companies/cty1', { version: 1, data: co('C') });
    assert.equal(r.status, 409); assert.equal(r.json.version, 2);
    r = await call('chu', 'GET', '/api/companies/cty1');
    assert.equal(r.json.version, 2); assert.equal(r.json.data.name, 'Công ty B');
    const bk = await db.q('SELECT name FROM company_backups WHERE company_id=$1', ['cty1']);
    assert.equal(bk.rows.length, 1); assert.equal(bk.rows[0].name, 'Công ty A');   // bản sao trước lần sửa đầu tiên trong ngày
    // tham số luật: chỉ quản trị
    r = await call('chu', 'PUT', '/api/settings', { version: 0, data: { brackets: [], params: [] } });
    assert.equal(r.json.version, 1);
    assert.equal((await call('chu', 'PUT', '/api/settings', { version: 0, data: { brackets: [], params: [] } })).status, 409);
    r = await call('chu', 'GET', '/api/data');
    assert.equal(r.json.settings.version, 1); assert.equal(r.json.companies.length, 1); assert.equal(r.json.companies[0].data.name, 'Công ty B');
    // nhân viên: sửa được, không xóa được, không sửa tham số luật
    const { json: { users } } = await call('chu', 'GET', '/api/users');
    const pw = (await call('chu', 'PATCH', '/api/users/' + users.find(u => u.username === 'nv1').id, { resetPassword: true })).json.password;
    await call('nv9', 'POST', '/api/login', { username: 'nv1', password: pw });
    await call('nv9', 'POST', '/api/password', { old: pw, password: 'NhanVien2027' });
    assert.equal((await call('nv9', 'PUT', '/api/companies/cty1', { version: 2, data: co('D') })).json.version, 3);
    assert.equal((await call('nv9', 'DELETE', '/api/companies/cty1', {})).status, 403);
    assert.equal((await call('nv9', 'PUT', '/api/settings', { version: 1, data: { brackets: [], params: [] } })).status, 403);
    // quản trị xóa → còn bản sao đánh dấu đã xóa
    assert.equal((await call('chu', 'DELETE', '/api/companies/cty1', {})).json.deleted, 1);
    assert.equal((await call('chu', 'GET', '/api/companies/cty1')).status, 404);
    assert.equal((await db.q('SELECT deleted, name FROM company_backups WHERE company_id=$1', ['cty1'])).rows[0].deleted, true);
    assert.equal((await call('chu', 'PUT', '/api/companies/cty1', { version: 3, data: co('E') })).status, 409);
    // bản sao: chỉ quản trị xem; danh sách có cờ đã xóa; lấy được dữ liệu ngày
    assert.equal((await call('nv9', 'GET', '/api/backups')).status, 403);
    r = await call('chu', 'GET', '/api/backups');
    assert.equal(r.json.backups.length, 1); assert.equal(r.json.backups[0].id, 'cty1'); assert.equal(r.json.backups[0].gone, true);
    r = await call('chu', 'GET', '/api/backups/cty1/' + r.json.backups[0].day);
    assert.equal(r.status, 200); assert.equal(r.json.id, 'cty1');
    assert.equal((await call('chu', 'GET', '/api/backups/cty1/2000-01-01')).status, 404);
  });
  test('đăng xuất', async () => {
    assert.equal((await call('chu', 'POST', '/api/logout', {})).status, 200);
    assert.equal((await call('chu', 'GET', '/')).loc, '/dang-nhap');
  });
});
