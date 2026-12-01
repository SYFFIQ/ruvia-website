// Ruvia Admin endpoints. The admin loads everything once (snapshot), keeps it in
// memory, and sends each change as a batch of record writes. The server checks the
// role's rights (src/admin/perms.ts) on every write, records who did it in the
// activity log, and refuses a write if someone else changed that record first.
import { can, type ModuleId, type Op } from '../../../src/admin/perms';
import type { ActivityEntry, AdminUser, Collection, Settings, Versions } from '../../../src/admin/types';
import { checkStaffLogin, clearCookie, currentStaff, hashPassword, requireStaff, sessionCookie, verifyPassword, type StaffRow } from './auth';
import { deleteRecord, newId, q, readAll, TABLES, tx, writeRecord, type Tx } from './db';
import { ApiError, email, isoNow, json, password } from './http';
import { addSamples, removeSamples, sampleCount } from './seed';

const COLLECTIONS = Object.keys(TABLES) as Collection[];
const MODULE: Record<Collection, ModuleId> = {
  products: 'products', categories: 'categories', inventory: 'inventory', orders: 'orders', customers: 'customers',
  reviews: 'reviews', vouchers: 'vouchers', draws: 'draws', content: 'content', users: 'users',
};

const toAdminUser = (s: { doc: Record<string, unknown>; last_sign_in?: string | Date | null; has_pw?: boolean }): AdminUser => ({
  ...(s.doc as unknown as AdminUser),
  lastSignIn: s.last_sign_in ? new Date(s.last_sign_in).toISOString() : undefined,
  hasPassword: !!s.has_pw,
});
const meOf = (s: StaffRow) => toAdminUser({ doc: s.doc, has_pw: !!s.password_hash });

async function log(t: Tx | null, userId: string, e: Pick<ActivityEntry, 'action' | 'entity' | 'entityId' | 'summary'>) {
  const sql = `INSERT INTO activity_log (id, user_id, action, entity, entity_id, summary) VALUES ($1, $2, $3, $4, $5, $6)`;
  const params = [newId('log'), userId, e.action, e.entity.slice(0, 60), e.entityId.slice(0, 200), e.summary.slice(0, 300)];
  if (t) await t.query(sql, params);
  else await q(sql, params);
}

// ── Sign-in ─────────────────────────────────────────────────────────────────
export async function adminLogin(body: Record<string, unknown>, url: URL) {
  const r = await checkStaffLogin(email(body.email), password(body.password));
  if (!r) throw new ApiError(401, 'That email and password don’t match a staff account.');
  if ('reason' in r) throw new ApiError(401, r.reason);
  await q(`UPDATE staff_users SET last_sign_in = now() WHERE id = $1`, [r.staff.id]);
  await log(null, r.staff.id, { action: 'Signed in', entity: 'Admin user', entityId: r.staff.id, summary: r.staff.name });
  return json({ me: { ...meOf(r.staff), hasPassword: true } }, 200, { 'Set-Cookie': await sessionCookie(url, 'staff', r.staff.id, r.hash) });
}

export async function adminLogout(req: Request, url: URL) {
  const s = await currentStaff(req);
  if (s) await log(null, s.id, { action: 'Signed out', entity: 'Admin user', entityId: s.id, summary: s.name });
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie(url, 'staff') });
}

export async function adminMe(req: Request) {
  const s = await currentStaff(req);
  return { me: s ? meOf(s) : null };
}

// ── Everything, for the admin's first load ──────────────────────────────────
export async function snapshot(req: Request) {
  const me = await requireStaff(req);
  const role = me.role as AdminUser['role'];
  const lists = await Promise.all(COLLECTIONS.filter((c) => c !== 'users').map(async (c) => [c, await readAll(c)] as const));
  const users = await q<{ doc: Record<string, unknown>; version: number; last_sign_in: string | null; has_pw: boolean }>(
    `SELECT doc, version, last_sign_in, password_hash IS NOT NULL AS has_pw FROM staff_users ORDER BY id`,
  );
  const [settings] = await q<{ doc: Settings; version: number }>(`SELECT doc, version FROM settings WHERE id = 'store'`);
  const activity = can(role, 'activity')
    ? await q<ActivityEntry>(`SELECT id, user_id AS "userId", action, entity, entity_id AS "entityId", summary, at FROM activity_log ORDER BY at DESC LIMIT 500`)
    : [];
  const db: Record<string, unknown> = {};
  const versions: Versions = {};
  for (const [c, rows] of lists) {
    db[c] = rows.map((r) => r.doc);
    versions[c] = Object.fromEntries(rows.map((r) => [(r.doc as { id: string }).id, r.version]));
  }
  db.users = users.map(toAdminUser);
  versions.users = Object.fromEntries(users.map((u) => [u.doc.id as string, u.version]));
  db.activity = activity.map((a) => ({ ...a, at: new Date(a.at).toISOString() }));
  db.settings = settings.doc;
  return { db, versions, settingsVersion: settings.version, me: meOf(me), samples: can(role, 'settings', 'U') ? await sampleCount() : 0 };
}

// ── Saving changes ──────────────────────────────────────────────────────────
interface BatchBody {
  puts?: { col?: unknown; rec?: unknown; v?: unknown }[];
  deletes?: { col?: unknown; id?: unknown }[];
  settings?: { doc?: unknown; v?: unknown };
  logs?: { action?: unknown; entity?: unknown; entityId?: unknown; summary?: unknown }[];
}
const LOG_ACTIONS = ['Created', 'Updated', 'Deleted', 'Reset'];
const isCol = (c: unknown): c is Collection => typeof c === 'string' && (COLLECTIONS as string[]).includes(c);

/** Applies one admin change (any number of record writes) all together, or not at all. */
export async function batch(req: Request, body: BatchBody) {
  const me = await requireStaff(req);
  const role = me.role as AdminUser['role'];
  const puts = (body.puts ?? []).map((p) => {
    if (!isCol(p.col)) throw new ApiError(400, 'Unknown list.');
    return { col: p.col, rec: p.rec as { id: string }, v: typeof p.v === 'number' ? p.v : null };
  });
  const deletes = (body.deletes ?? []).map((d) => {
    if (!isCol(d.col) || typeof d.id !== 'string') throw new ApiError(400, 'Unknown record.');
    return { col: d.col, id: d.id };
  });
  if (puts.length + deletes.length > 300) throw new ApiError(400, 'That change is too big to save at once.');

  // Rights: the role's own, plus what an order change needs (stock, voucher use, points).
  const ordersWork = puts.some((p) => p.col === 'orders') && (can(role, 'orders', 'C') || can(role, 'orders', 'U'));
  const allowed = (col: Collection, op: Op) =>
    can(role, MODULE[col], op) ||
    (col === 'inventory' && op === 'C' && can(role, 'products', 'C')) ||
    (col === 'inventory' && op === 'D' && can(role, 'products', 'D')) ||
    (ordersWork && op === 'U' && (col === 'inventory' || col === 'vouchers' || col === 'customers'));
  const deny = (col: Collection) => new ApiError(403, `Your role (${role}) can’t make that change to ${TABLES[col].label.toLowerCase()}s.`);
  for (const p of puts) if (!allowed(p.col, p.v === null ? 'C' : 'U')) throw deny(p.col);
  for (const d of deletes) if (!allowed(d.col, 'D')) throw deny(d.col);
  if (body.settings && !can(role, 'settings', 'U')) throw new ApiError(403, 'Only a Super Admin can change settings.');
  if (deletes.some((d) => d.col === 'users' && d.id === me.id)) throw new ApiError(400, 'You can’t delete your own account.');

  const versions: Versions = {};
  let settingsVersion: number | undefined;
  await tx(async (t) => {
    // Parents before children (a category before its products, a product before its stock).
    const order = ['categories', 'products', 'inventory', 'customers', 'orders', 'reviews', 'vouchers', 'draws', 'content', 'users'];
    for (const p of [...puts].sort((a, b) => order.indexOf(a.col) - order.indexOf(b.col))) {
      if (p.col === 'users' && p.rec.id === me.id && (p.rec as unknown as AdminUser).role !== role) throw new ApiError(400, 'You can’t change your own role.');
      const v = await writeRecord(t, p.col, p.rec, p.v);
      (versions[p.col] ??= {})[p.rec.id] = v;
    }
    for (const d of [...deletes].sort((a, b) => order.indexOf(b.col) - order.indexOf(a.col))) await deleteRecord(t, d.col, d.id);
    if (body.settings) {
      const doc = body.settings.doc;
      if (!doc || typeof doc !== 'object') throw new ApiError(400, 'Settings are missing.');
      const rows = await t.query<{ version: number }>(
        `UPDATE settings SET doc = $1, version = version + 1, updated_at = now() WHERE id = 'store' AND version = $2 RETURNING version`,
        [JSON.stringify(doc), Number(body.settings.v)],
      );
      if (!rows.length) throw new ApiError(409, 'Settings were changed by someone else. The latest version has been loaded; make your change again.');
      settingsVersion = rows[0].version;
    }
    // There must always be an active Super Admin.
    if (puts.some((p) => p.col === 'users') || deletes.some((d) => d.col === 'users')) {
      const [r] = await t.query<{ n: string }>(`SELECT count(*) AS n FROM staff_users WHERE role = 'super' AND status = 'Active'`);
      if (Number(r.n) < 1) throw new ApiError(400, 'There must always be one active Super Admin.');
    }
    for (const l of (body.logs ?? []).slice(0, 20)) {
      if (typeof l.action !== 'string' || !LOG_ACTIONS.includes(l.action)) continue;
      await log(t, me.id, { action: l.action as ActivityEntry['action'], entity: String(l.entity ?? ''), entityId: String(l.entityId ?? ''), summary: String(l.summary ?? '') });
    }
  });
  return { versions, settingsVersion };
}

// ── Passwords ───────────────────────────────────────────────────────────────
/** A Super Admin sets anyone's password; anyone can change their own (with their current one). */
export async function setStaffPassword(req: Request, id: string, body: Record<string, unknown>, url: URL) {
  const me = await requireStaff(req);
  const pw = password(body.password, { forNew: true });
  const self = id === me.id;
  if (self) {
    if (!(await verifyPassword(String(body.current ?? ''), me.password_hash))) throw new ApiError(400, 'Your current password isn’t right.');
  } else if (!can(me.role as AdminUser['role'], 'users', 'U')) throw new ApiError(403, 'Only a Super Admin can set someone else’s password.');
  const hash = await hashPassword(pw);
  const rows = await q<{ name: string }>(`UPDATE staff_users SET password_hash = $2, updated_at = now() WHERE id = $1 RETURNING name`, [id, hash]);
  if (!rows.length) throw new ApiError(404, 'That admin user doesn’t exist.');
  await log(null, me.id, { action: 'Updated', entity: 'Admin user', entityId: id, summary: `${rows[0].name}: password ${self ? 'changed' : 'set'}` });
  // Changing your own password signs out your other sessions; this one stays signed in.
  return json({ ok: true }, 200, self ? { 'Set-Cookie': await sessionCookie(url, 'staff', id, hash) } : undefined);
}

// ── Sample data ─────────────────────────────────────────────────────────────
export async function sampleData(req: Request, body: Record<string, unknown>) {
  const me = await requireStaff(req);
  if (!can(me.role as AdminUser['role'], 'settings', 'U')) throw new ApiError(403, 'Only a Super Admin can change the sample data.');
  if (body.action === 'remove') await removeSamples();
  else if (body.action === 'add') await addSamples();
  else throw new ApiError(400, 'Choose remove or add.');
  await log(null, me.id, { action: 'Reset', entity: 'Sample data', entityId: '-', summary: body.action === 'remove' ? 'Sample orders, customers, reviews and draws removed' : 'Sample data added back' });
  return { samples: await sampleCount(), at: isoNow() };
}
