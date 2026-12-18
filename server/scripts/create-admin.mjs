// Tạo tài khoản quản trị, hoặc đặt lại mật khẩu nếu tên đã có (dùng khi quên mật khẩu quản trị).
//   node scripts/create-admin.mjs <tên-đăng-nhập> [họ tên] [--owner]
//   Docker: docker compose exec app node scripts/create-admin.mjs admin
// In ra mật khẩu tạm; người dùng bắt buộc đổi ở lần đăng nhập đầu.
import { q, pool, migrate } from '../src/db.mjs';
import { hashPassword, randomPassword, newId } from '../src/auth.mjs';

const args = process.argv.slice(2);
const owner = args.includes('--owner');
const [username, ...rest] = args.filter(a => a !== '--owner');
if (!username || !/^[A-Za-z0-9._@-]{3,60}$/.test(username)) {
  console.error('Dùng: node scripts/create-admin.mjs <tên-đăng-nhập> [họ tên] [--owner]  (tên 3–60 ký tự: chữ không dấu, số, . _ - @)');
  process.exit(1);
}
const name = rest.join(' ').trim() || 'Quản trị';
try {
  await migrate();
  const pw = randomPassword(), hash = await hashPassword(pw);
  const { rows } = await q('SELECT id FROM users WHERE lower(username)=lower($1)', [username]);
  if (rows[0]) {
    await q(`UPDATE users SET password_hash=$2, role='admin', active=true, must_change=true${owner ? ', is_owner=true' : ''} WHERE id=$1`, [rows[0].id, hash]);
    await q('DELETE FROM sessions WHERE user_id=$1', [rows[0].id]);
    console.log(`Đã đặt lại mật khẩu cho "${username}" (quyền quản trị).`);
  } else {
    const { rows: c } = await q('SELECT count(*)::int AS n FROM users');
    await q(`INSERT INTO users(id, username, name, password_hash, role, is_owner, must_change) VALUES($1,$2,$3,$4,'admin',$5,true)`,
      [newId(), username, name, hash, owner || c[0].n === 0]);
    console.log(`Đã tạo tài khoản quản trị "${username}".`);
  }
  console.log(`Mật khẩu tạm: ${pw}`);
} finally {
  await pool.end();
}
