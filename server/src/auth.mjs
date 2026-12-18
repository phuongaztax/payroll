// Mật khẩu (scrypt) + phiên đăng nhập (cookie httpOnly, chỉ lưu băm SHA-256 của token trong DB) + chặn dò mật khẩu
import crypto from 'node:crypto';
import { q } from './db.mjs';

const N = 16384, R = 8, P = 1, KEYLEN = 64;
const scrypt = (pw, salt) => new Promise((ok, no) =>
  crypto.scrypt(pw, salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? no(e) : ok(k)));

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const k = await scrypt(String(pw), salt);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${k.toString('base64')}`;
}

export async function verifyPassword(pw, stored) {
  try {
    const [alg, n, r, p, s, h] = String(stored).split('$');
    if (alg !== 'scrypt' || +n !== N || +r !== R || +p !== P) return false;
    const k = await scrypt(String(pw), Buffer.from(s, 'base64'));
    const want = Buffer.from(h, 'base64');
    return want.length === k.length && crypto.timingSafeEqual(want, k);
  } catch { return false; }
}

// Mật khẩu hợp lệ: ≥ 8 ký tự, có chữ và số
export function weakPassword(pw) {
  pw = String(pw || '');
  if (pw.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự';
  if (pw.length > 200) return 'Mật khẩu quá dài';
  if (!/[A-Za-zÀ-ỹ]/.test(pw) || !/\d/.test(pw)) return 'Mật khẩu cần có cả chữ và số';
  return null;
}

export const randomPassword = () => {
  const a = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = ''; const b = crypto.randomBytes(12);
  for (const x of b) s += a[x % a.length];
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8) + '7';
};

export const newId = () => 'u_' + crypto.randomBytes(9).toString('base64url');
const sha = t => crypto.createHash('sha256').update(t).digest('hex');

const IDLE_MS = 12 * 3600e3;          // không dùng 12 giờ thì hết phiên
const MAX_MS = 7 * 24 * 3600e3;       // tối đa 7 ngày

export async function createSession(userId, ip, ua) {
  const token = crypto.randomBytes(32).toString('base64url');
  await q(`INSERT INTO sessions(token_hash,user_id,expires_at,ip,ua) VALUES($1,$2,$3,$4,$5)`,
    [sha(token), userId, new Date(Date.now() + IDLE_MS), ip, String(ua || '').slice(0, 300)]);
  return token;
}

export async function getSession(token) {
  if (!token || token.length > 100) return null;
  const { rows } = await q(`SELECT s.token_hash, s.created_at, s.expires_at, u.id, u.username, u.name, u.role, u.is_owner, u.active, u.must_change
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1`, [sha(token)]);
  const s = rows[0];
  if (!s) return null;
  const now = Date.now();
  if (!s.active || s.expires_at.getTime() < now || now - s.created_at.getTime() > MAX_MS) {
    await q('DELETE FROM sessions WHERE token_hash=$1', [s.token_hash]);
    return null;
  }
  if (s.expires_at.getTime() - now < IDLE_MS - 5 * 60e3)
    await q('UPDATE sessions SET expires_at=$2 WHERE token_hash=$1', [s.token_hash, new Date(now + IDLE_MS)]);
  return { id: s.id, username: s.username, name: s.name, role: s.is_owner ? 'admin' : s.role, isOwner: s.is_owner, mustChange: s.must_change, tokenHash: s.token_hash };
}

export const dropSession = token => q('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]);
export const dropUserSessions = (userId, exceptHash) =>
  q('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [userId, exceptHash || '']);

// Chặn dò mật khẩu: 5 lần sai / tài khoản / 15 phút, 30 lần sai / IP / 15 phút
const fails = new Map();
const WIN = 15 * 60e3;
const hit = k => { const now = Date.now(); const a = (fails.get(k) || []).filter(t => now - t < WIN); fails.set(k, a); return a; };
export function locked(username, ip) {
  return hit('u:' + String(username).toLowerCase()).length >= 5 || hit('ip:' + ip).length >= 30;
}
export function noteFail(username, ip) {
  hit('u:' + String(username).toLowerCase()).push(Date.now());
  hit('ip:' + ip).push(Date.now());
}
export function clearFails(username) { fails.delete('u:' + String(username).toLowerCase()); }
setInterval(() => { for (const k of fails.keys()) if (!hit(k).length) fails.delete(k); }, WIN).unref();
