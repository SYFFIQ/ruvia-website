// Passwords and sign-in sessions, with the Web Crypto API (no extra packages).
//
// Passwords: PBKDF2-SHA256, 600,000 rounds, a random salt per password.
// Sessions: a signed token in an HttpOnly cookie (`rv_customer` for shoppers,
// `rv_staff` for Ruvia Admin). It names the account and ends with a short
// fingerprint of the password hash, so changing a password signs out old sessions.
import { STAFF } from '../../../src/data/staff';
import { q } from './db';
import { ApiError, cookie, env, readCookie } from './http';

const enc = new TextEncoder();
const ROUNDS = 600_000;

const b64u = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function pbkdf2(pw: string, salt: Uint8Array, rounds: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: rounds }, key, 256));
}

export async function hashPassword(pw: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2-sha256$${ROUNDS}$${b64u(salt)}$${b64u(await pbkdf2(pw, salt, ROUNDS))}`;
}

export async function verifyPassword(pw: string, stored: string | null | undefined) {
  const [scheme, rounds, salt, hash] = (stored ?? '').split('$');
  if (scheme !== 'pbkdf2-sha256' || !rounds || !salt || !hash) return false;
  return sameBytes(await pbkdf2(pw, fromB64u(salt), Number(rounds)), fromB64u(hash));
}

/** Spends about as long as a real check, so a wrong email and a wrong password take the same time. */
export const slowNo = async () => {
  await pbkdf2('x', new Uint8Array(16), ROUNDS);
  return false;
};

// ── Session tokens ──────────────────────────────────────────────────────────
let secretKey: Promise<CryptoKey> | null = null;

/** SESSION_SECRET if set, else a random secret made once and kept in the database. */
async function loadSecret() {
  let secret = env('SESSION_SECRET');
  if (!secret) {
    const fresh = b64u(crypto.getRandomValues(new Uint8Array(32)));
    await q(`INSERT INTO app_meta (key, value) VALUES ('session_secret', $1) ON CONFLICT (key) DO NOTHING`, [fresh]);
    secret = (await q<{ value: string }>(`SELECT value FROM app_meta WHERE key = 'session_secret'`))[0].value;
  }
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}
const key = () => (secretKey ??= loadSecret().catch((e) => {
  secretKey = null;
  throw e;
}));

export type Kind = 'customer' | 'staff';
interface Claims { sub: string; kind: Kind; pv: string; exp: number }

const COOKIE: Record<Kind, string> = { customer: 'rv_customer', staff: 'rv_staff' };
const LIFETIME: Record<Kind, number> = { customer: 30 * 86_400, staff: 12 * 3_600 };
const fingerprint = (hash: string | null) => (hash ?? '').slice(-10);

async function sign(c: Claims) {
  const body = b64u(enc.encode(JSON.stringify(c)));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', await key(), enc.encode(body)));
  return `${body}.${b64u(mac)}`;
}

async function unsign(token: string | null, kind: Kind): Promise<Claims | null> {
  if (!token) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await key(), fromB64u(mac) as BufferSource, enc.encode(body));
    if (!ok) return null;
    const c = JSON.parse(new TextDecoder().decode(fromB64u(body))) as Claims;
    return c.kind === kind && c.exp > Date.now() / 1000 ? c : null;
  } catch {
    return null;
  }
}

/** The Set-Cookie header that signs someone in. */
export async function sessionCookie(url: URL, kind: Kind, id: string, passwordHash: string) {
  const token = await sign({ sub: id, kind, pv: fingerprint(passwordHash), exp: Math.floor(Date.now() / 1000) + LIFETIME[kind] });
  return cookie(url, COOKIE[kind], token, LIFETIME[kind]);
}
export const clearCookie = (url: URL, kind: Kind) => cookie(url, COOKIE[kind], '', 0);

// ── Who is signed in ─────────────────────────────────────────────────────────
export interface CustomerRow { id: string; name: string; email: string; status: string; rewards_points: number; password_hash: string | null; doc: Record<string, unknown> }
export interface StaffRow { id: string; name: string; email: string; role: string; status: string; password_hash: string | null; doc: Record<string, unknown> }

export async function currentCustomer(req: Request): Promise<CustomerRow | null> {
  const c = await unsign(readCookie(req, COOKIE.customer), 'customer');
  if (!c) return null;
  const [row] = await q<CustomerRow>(`SELECT id, name, email, status, rewards_points, password_hash, doc FROM customers WHERE id = $1`, [c.sub]);
  if (!row || !row.password_hash || fingerprint(row.password_hash) !== c.pv || row.status !== 'Active') return null;
  return row;
}

export async function currentStaff(req: Request): Promise<StaffRow | null> {
  const c = await unsign(readCookie(req, COOKIE.staff), 'staff');
  if (!c) return null;
  const [row] = await q<StaffRow>(`SELECT id, name, email, role, status, password_hash, doc FROM staff_users WHERE id = $1`, [c.sub]);
  if (!row || !row.password_hash || fingerprint(row.password_hash) !== c.pv || row.status !== 'Active') return null;
  return row;
}

export async function requireStaff(req: Request): Promise<StaffRow> {
  const s = await currentStaff(req);
  if (!s) throw new ApiError(401, 'Your admin session has ended. Sign in again.');
  return s;
}

/**
 * Checks a staff login. A starting staff account with no password yet accepts
 * ADMIN_SEED_PASSWORD once, and keeps it as its own password.
 */
export async function checkStaffLogin(email: string, pw: string): Promise<{ staff: StaffRow; hash: string } | { reason: string } | null> {
  const [row] = await q<StaffRow>(`SELECT id, name, email, role, status, password_hash, doc FROM staff_users WHERE lower(email) = $1`, [email]);
  if (!row) return null;
  let hash = row.password_hash;
  if (!hash) {
    const seedPw = env('ADMIN_SEED_PASSWORD');
    if (!seedPw || pw !== seedPw || !STAFF.some((s) => s.id === row.id)) {
      await slowNo();
      return { reason: seedPw ? 'That email and password don’t match.' : 'No staff password is set yet. Add ADMIN_SEED_PASSWORD in Netlify (see README), then sign in with it.' };
    }
    hash = await hashPassword(pw);
    await q(`UPDATE staff_users SET password_hash = $2 WHERE id = $1 AND password_hash IS NULL`, [row.id, hash]);
  } else if (!(await verifyPassword(pw, hash))) {
    return { reason: 'That email and password don’t match.' };
  }
  if (row.status !== 'Active') return { reason: row.status === 'Invited' ? 'This admin account hasn’t been activated yet. Ask a Super Admin.' : 'This admin account is deactivated. Ask a Super Admin to turn it back on.' };
  return { staff: row, hash };
}
