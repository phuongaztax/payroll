// Kết nối PostgreSQL + tạo bảng (chạy lại nhiều lần vẫn an toàn)
import pg from 'pg';

// DATABASE_URL (vd: postgresql://user:matkhau@127.0.0.1:5434/payroll – ký tự @ trong mật khẩu viết %40)
// hoặc các biến chuẩn PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE (dùng trong Docker)
const url = process.env.DATABASE_URL;
if (!url && !process.env.PGHOST) {
  console.error('Thiếu DATABASE_URL hoặc PGHOST/PGUSER/PGPASSWORD/PGDATABASE');
  process.exit(1);
}
export const pool = new pg.Pool(url ? { connectionString: url, max: 10 } : { max: 10 });

export const q = (sql, params) => pool.query(sql, params);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            text PRIMARY KEY,
  username      text NOT NULL,
  name          text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'staff' CHECK (role IN ('admin','staff')),
  is_owner      boolean NOT NULL DEFAULT false,
  active        boolean NOT NULL DEFAULT true,
  must_change   boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login    timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (lower(username));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  ip         text,
  ua         text
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- Nhật ký đăng nhập
CREATE TABLE IF NOT EXISTS login_log (
  id       bigserial PRIMARY KEY,
  at       timestamptz NOT NULL DEFAULT now(),
  username text,
  ok       boolean NOT NULL,
  ip       text
);
`;

export async function migrate() {
  await q(SCHEMA);
  const { STORE_SCHEMA } = await import('./store.mjs');   // bảng dữ liệu bảng lương (công ty, tham số luật, bản sao)
  await q(STORE_SCHEMA);
}
