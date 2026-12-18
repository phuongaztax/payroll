// Lưu dữ liệu bảng lương trên máy chủ: mỗi công ty (khách hàng) một bản ghi JSON có số phiên bản (chống ghi đè khi 2 người cùng sửa),
// tham số luật dùng chung (app_state 'settings'). Bản sao hằng ngày trước lần sửa/xóa đầu tiên trong ngày (giữ BACKUP_DAYS ngày).
import { q, pool } from './db.mjs';

export const BACKUP_DAYS = 30;
export const ID_RE = /^[\w-]{1,40}$/;

export const STORE_SCHEMA = `
CREATE TABLE IF NOT EXISTS companies (
  id         text PRIMARY KEY,
  name       text NOT NULL DEFAULT '',
  mst        text NOT NULL DEFAULT '',
  data       text NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
CREATE TABLE IF NOT EXISTS company_backups (
  company_id text NOT NULL,
  day        date NOT NULL,
  name       text NOT NULL DEFAULT '',
  data       text NOT NULL,
  deleted    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, day)
);
CREATE TABLE IF NOT EXISTS app_state (
  key        text PRIMARY KEY,
  data       text NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
`;

export class StoreError extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }

/* Kiểm dữ liệu một công ty trước khi lưu */
export function checkCompany(id, data) {
  if (!ID_RE.test(id)) throw new StoreError(400, 'Mã công ty không hợp lệ');
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new StoreError(400, 'Dữ liệu công ty không hợp lệ');
  if (data.id !== id) throw new StoreError(400, 'Mã công ty trong dữ liệu không khớp');
  if (!Array.isArray(data.employees) || typeof data.payrolls !== 'object' || data.payrolls === null) throw new StoreError(400, 'Thiếu danh sách nhân viên hoặc bảng lương');
  return { name: String(data.name || '').slice(0, 300), mst: String(data.mst || '').slice(0, 40) };
}

/* Toàn bộ dữ liệu cho app: ghép chuỗi JSON đã lưu, không parse lại (nhanh với nhiều công ty) */
export async function loadAll() {
  const [s, c] = await Promise.all([
    q(`SELECT data, version FROM app_state WHERE key='settings'`),
    q(`SELECT id, version, data FROM companies ORDER BY lower(name), id`),
  ]);
  const st = s.rows[0];
  return '{"settings":' + (st ? `{"version":${st.version},"data":${st.data}}` : 'null')
    + ',"companies":[' + c.rows.map(r => `{"id":${JSON.stringify(r.id)},"version":${r.version},"data":${r.data}}`).join(',') + ']}';
}

export async function getCompany(id) {
  const { rows } = await q('SELECT id, version, data FROM companies WHERE id=$1', [id]);
  return rows[0] ? `{"id":${JSON.stringify(rows[0].id)},"version":${rows[0].version},"data":${rows[0].data}}` : null;
}

async function backupToday(client, id, deleted) {
  await client.query(`INSERT INTO company_backups(company_id, day, name, data, deleted)
    SELECT id, current_date, name, data, $2 FROM companies WHERE id=$1
    ON CONFLICT (company_id, day) DO ${deleted ? 'UPDATE SET data=EXCLUDED.data, name=EXCLUDED.name, deleted=true' : 'NOTHING'}`, [id, !!deleted]);
}

/* Lưu công ty: version 0 = tạo mới; khác 0 phải đúng phiên bản đang lưu, sai → 409 kèm phiên bản hiện tại */
export async function saveCompany(id, version, data, userId) {
  const meta = checkCompany(id, data);
  const text = JSON.stringify(data);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const cur = (await client.query('SELECT version FROM companies WHERE id=$1 FOR UPDATE', [id])).rows[0];
    if (!version) {
      if (cur) throw new StoreError(409, 'Công ty này đã có trên máy chủ (do người khác tạo)', { version: cur.version });
      await client.query('INSERT INTO companies(id, name, mst, data, version, updated_by) VALUES($1,$2,$3,$4,1,$5)', [id, meta.name, meta.mst, text, userId]);
      await client.query('COMMIT');
      return 1;
    }
    if (!cur) throw new StoreError(409, 'Công ty này đã bị xóa trên máy chủ', { version: 0 });
    if (cur.version !== version) throw new StoreError(409, 'Công ty này vừa được người khác sửa', { version: cur.version });
    await backupToday(client, id, false);
    await client.query('UPDATE companies SET name=$2, mst=$3, data=$4, version=version+1, updated_at=now(), updated_by=$5 WHERE id=$1', [id, meta.name, meta.mst, text, userId]);
    await client.query('COMMIT');
    return version + 1;
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
  finally { client.release(); }
}

export async function deleteCompany(id) {
  if (!ID_RE.test(id)) throw new StoreError(400, 'Mã công ty không hợp lệ');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await backupToday(client, id, true);
    const r = await client.query('DELETE FROM companies WHERE id=$1', [id]);
    await client.query('COMMIT');
    return r.rowCount;
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; }
  finally { client.release(); }
}

/* Tham số luật dùng chung: version 0 = chưa có */
export async function saveSettings(version, data, userId) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.brackets) || !Array.isArray(data.params)) throw new StoreError(400, 'Tham số luật không hợp lệ');
  const text = JSON.stringify(data);
  const r = version
    ? await q(`UPDATE app_state SET data=$2, version=version+1, updated_at=now(), updated_by=$3 WHERE key='settings' AND version=$1 RETURNING version`, [version, text, userId])
    : await q(`INSERT INTO app_state(key, data, version, updated_by) VALUES('settings', $1, 1, $2) ON CONFLICT (key) DO NOTHING RETURNING version`, [text, userId]);
  if (!r.rows[0]) {
    const cur = (await q(`SELECT version FROM app_state WHERE key='settings'`)).rows[0];
    throw new StoreError(409, 'Tham số luật vừa được người khác sửa', { version: cur ? cur.version : 0 });
  }
  return r.rows[0].version;
}

/* Danh sách bản sao hằng ngày (không kèm dữ liệu), mới nhất trước */
export async function listBackups() {
  const { rows } = await q(`SELECT b.company_id AS id, to_char(b.day, 'YYYY-MM-DD') AS day, b.name, b.deleted, length(b.data) AS size,
    (c.id IS NULL) AS gone FROM company_backups b LEFT JOIN companies c ON c.id = b.company_id ORDER BY b.day DESC, lower(b.name)`);
  return rows;
}
export async function getBackup(id, day) {
  if (!ID_RE.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new StoreError(400, 'Tham số không hợp lệ');
  const { rows } = await q('SELECT data FROM company_backups WHERE company_id=$1 AND day=$2::date', [id, day]);
  return rows[0] ? rows[0].data : null;
}

export async function pruneBackups() {
  await q(`DELETE FROM company_backups WHERE day < current_date - $1::int`, [BACKUP_DAYS]);
}
