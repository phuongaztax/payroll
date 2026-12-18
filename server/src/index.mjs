// Khởi động máy chủ Bảng Lương AZ.
//   Biến môi trường: DATABASE_URL hoặc PG*, PORT (mặc định 3000), HOST (mặc định 127.0.0.1; Docker: 0.0.0.0),
//   APP_HTML (đường dẫn Bang_luong_AZ.html), TRUST_PROXY=1 khi đứng sau nginx/Caddy, COOKIE_SECURE.
//   Lần đầu (chưa có tài khoản nào): ADMIN_USERNAME [+ ADMIN_PASSWORD] → tạo chủ sở hữu (quản trị).
import http from 'node:http';
import fs from 'node:fs';
import { q, pool, migrate } from './db.mjs';
import { hashPassword, randomPassword, weakPassword, newId } from './auth.mjs';
import { handle, APP_HTML } from './app.mjs';
import { pruneBackups } from './store.mjs';

const PORT = +process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1';

async function bootstrapAdmin() {
  const { rows } = await q('SELECT count(*)::int AS n FROM users');
  if (rows[0].n > 0) return;
  const username = process.env.ADMIN_USERNAME;
  if (!username) {
    console.warn('Chưa có tài khoản nào. Đặt ADMIN_USERNAME rồi khởi động lại, hoặc chạy: node scripts/create-admin.mjs <tên-đăng-nhập>');
    return;
  }
  let pw = process.env.ADMIN_PASSWORD, shown = false;
  if (!pw || weakPassword(pw)) { pw = randomPassword(); shown = true; }
  await q(`INSERT INTO users(id, username, name, password_hash, role, is_owner, must_change) VALUES($1,$2,$3,$4,'admin',true,true)`,
    [newId(), username, process.env.ADMIN_NAME || 'Quản trị', await hashPassword(pw)]);
  console.log(`Đã tạo tài khoản chủ sở hữu "${username}"` + (shown ? ` – mật khẩu tạm: ${pw}` : ' với ADMIN_PASSWORD') + ' (bắt buộc đổi ở lần đăng nhập đầu)');
}

await migrate();
await bootstrapAdmin();
if (!fs.existsSync(APP_HTML)) console.warn('CẢNH BÁO: không thấy file app', APP_HTML, '(chạy npm run build ở thư mục gốc)');

// Dọn phiên hết hạn mỗi giờ
setInterval(() => q(`DELETE FROM sessions WHERE expires_at < now() OR created_at < now() - interval '7 days'`).catch(e => console.error(e)), 3600e3).unref();
// Bản sao công ty hằng ngày: chỉ giữ BACKUP_DAYS ngày gần nhất
pruneBackups().catch(e => console.error(e)); setInterval(() => pruneBackups().catch(e => console.error(e)), 6 * 3600e3).unref();

const server = http.createServer(handle);
server.headersTimeout = 20e3; server.requestTimeout = 120e3;   // tải lên dữ liệu công ty lớn qua mạng chậm
server.listen(PORT, HOST, () => console.log(`Bảng Lương AZ (máy chủ) đang chạy: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}  – app: ${APP_HTML}`));

const stop = () => { server.close(); pool.end().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 5e3).unref(); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
