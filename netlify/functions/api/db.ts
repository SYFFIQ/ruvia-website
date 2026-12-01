// Database access for the API: one query, a transaction, and reading/writing a
// record (its columns and `doc` together). The table for each admin collection,
// and which columns come from which fields, is in TABLES below.
import { getDatabase, type DatabaseConnection } from '@netlify/database';
import type { Collection } from '../../../src/admin/types';
import { ApiError } from './http';

export type Row = Record<string, unknown>;
export interface Tx { query<T = Row>(text: string, params?: unknown[]): Promise<T[]> }

let conn: DatabaseConnection | null = null;
const database = () => (conn ??= getDatabase());

/** One statement. On Netlify it goes over HTTP, which suits short-lived functions. */
export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const db = database();
  if (db.driver === 'serverless') return (await db.httpClient.query(text, params)) as T[];
  return (await db.pool.query(text, params)).rows as T[];
}

interface PgClient {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  release(destroy?: boolean): void;
}

/** Several statements that all happen or none do. */
export async function tx<T>(fn: (t: Tx) => Promise<T>): Promise<T> {
  const client = (await (database().pool as { connect(): Promise<unknown> }).connect()) as PgClient;
  const t: Tx = { query: async <R,>(text: string, params: unknown[] = []) => (await client.query(text, params)).rows as R[] };
  try {
    await client.query('BEGIN');
    const out = await fn(t);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    // Close the connection instead of keeping it: a paused function would leave it stale.
    client.release(true);
  }
}

// ── Tables ──────────────────────────────────────────────────────────────────
type AnyRec = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Col = [column: string, value: (r: AnyRec) => unknown];
interface TableDef { table: string; key: string; label: string; cols: Col[]; order: string }

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const optNum = (v: unknown) => (v === undefined || v === null || v === '' ? null : num(v));
const time = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : new Date().toISOString());

/** Admin collection → table, key column, and the columns taken from each record. */
export const TABLES: Record<Collection, TableDef> = {
  categories: {
    table: 'categories', key: 'id', label: 'Category', order: 'sort_order, id',
    cols: [['name', (r) => r.name], ['slug', (r) => r.slug], ['sort_order', (r) => Math.round(num(r.order))]],
  },
  products: {
    table: 'products', key: 'id', label: 'Product', order: 'created_at DESC, id',
    cols: [
      ['slug', (r) => r.slug], ['name', (r) => r.name], ['category_id', (r) => r.categoryId], ['price', (r) => num(r.price)],
      ['sale_price', (r) => optNum(r.salePrice)], ['sku', (r) => r.sku ?? null], ['status', (r) => r.status], ['created_at', (r) => time(r.createdAt)],
    ],
  },
  inventory: {
    table: 'inventory', key: 'product_id', label: 'Stock', order: 'product_id',
    cols: [['on_hand', (r) => Math.floor(num(r.onHand))], ['reorder_level', (r) => Math.floor(num(r.reorderLevel))]],
  },
  customers: {
    table: 'customers', key: 'id', label: 'Customer', order: 'created_at DESC, id',
    cols: [
      ['email', (r) => r.email], ['name', (r) => r.name], ['phone', (r) => r.phone ?? ''], ['status', (r) => r.status],
      ['rewards_points', (r) => Math.floor(num(r.rewardsPoints))], ['created_at', (r) => time(r.joinedAt)],
    ],
  },
  orders: {
    table: 'orders', key: 'id', label: 'Order', order: 'created_at DESC, id',
    cols: [
      ['customer_id', (r) => r.customerId || null], ['subtotal', (r) => num(r.subtotal)], ['discount', (r) => num(r.discount)],
      ['shipping', (r) => num(r.shipping)], ['total', (r) => num(r.total)], ['voucher_code', (r) => r.voucherCode || null],
      ['payment_status', (r) => r.paymentStatus], ['fulfilment_status', (r) => r.fulfilmentStatus], ['source', (r) => r.source],
      ['created_at', (r) => time(r.createdAt)],
    ],
  },
  reviews: {
    table: 'reviews', key: 'id', label: 'Review', order: 'created_at DESC, id',
    cols: [['product_id', (r) => r.productId], ['customer_id', (r) => r.customerId], ['rating', (r) => Math.round(num(r.rating))], ['status', (r) => r.status], ['created_at', (r) => time(r.createdAt)]],
  },
  vouchers: {
    table: 'vouchers', key: 'id', label: 'Voucher', order: 'id',
    cols: [
      ['code', (r) => String(r.code ?? '').toUpperCase()], ['type', (r) => r.type], ['value', (r) => num(r.value)], ['min_spend', (r) => num(r.minSpend)],
      ['starts_at', (r) => time(r.startsAt)], ['ends_at', (r) => time(r.endsAt)], ['usage_limit', (r) => Math.floor(num(r.usageLimit))],
      ['used', (r) => Math.floor(num(r.used))], ['applies_to', (r) => r.appliesTo || 'all'], ['active', (r) => r.active !== false],
    ],
  },
  draws: {
    table: 'lucky_draws', key: 'id', label: 'Lucky draw', order: 'starts_at DESC, id',
    cols: [['name', (r) => r.name], ['status', (r) => r.status], ['published', (r) => !!r.published], ['starts_at', (r) => time(r.startsAt)], ['ends_at', (r) => time(r.endsAt)]],
  },
  content: {
    table: 'content_items', key: 'id', label: 'Content', order: 'id',
    cols: [['type', (r) => r.type], ['title', (r) => r.title], ['status', (r) => r.status]],
  },
  users: {
    table: 'staff_users', key: 'id', label: 'Admin user', order: 'id',
    cols: [['email', (r) => r.email], ['name', (r) => r.name], ['role', (r) => r.role], ['status', (r) => r.status], ['last_sign_in', (r) => (r.lastSignIn ? time(r.lastSignIn) : null)]],
  },
};

/** Fields that live only in their own columns, never in `doc`. */
const PRIVATE = ['password', 'passwordHash', 'demoPassword', 'hasPassword'];
const cleanDoc = (rec: AnyRec) => {
  const d = { ...rec };
  for (const k of PRIVATE) delete d[k];
  return d;
};

function checkRecord(col: Collection, rec: unknown): AnyRec {
  if (!rec || typeof rec !== 'object' || typeof (rec as AnyRec).id !== 'string' || !(rec as AnyRec).id) throw new ApiError(400, `${TABLES[col].label} needs an id.`);
  return rec as AnyRec;
}

const dbError = (e: unknown, col: Collection, id: string): never => {
  const code = (e as { code?: string }).code;
  const label = TABLES[col].label;
  if (code === '23505') throw new ApiError(409, `${label} ${id}: another record already uses that ${col === 'vouchers' ? 'code' : col === 'products' || col === 'categories' ? 'slug' : 'email or id'}.`);
  if (code === '23503') throw new ApiError(409, `${label} ${id} points to a record that doesn’t exist (or is still in use).`);
  if (code === '23514' || code === '22P02' || code === '23502') throw new ApiError(400, `${label} ${id} has a value the database can’t store.`);
  throw e;
};

/**
 * Creates (expected = null) or updates (expected = the version last read) one
 * record. Returns its new version. An update whose version has moved on is refused.
 */
export async function writeRecord(t: Tx, col: Collection, input: unknown, expected: number | null): Promise<number> {
  const rec = checkRecord(col, input);
  const def = TABLES[col];
  const values = def.cols.map(([, get]) => get(rec));
  const doc = JSON.stringify(cleanDoc(rec));
  try {
    if (expected === null) {
      const names = [def.key, ...def.cols.map(([c]) => c), 'doc'];
      const params = [rec.id, ...values, doc];
      const rows = await t.query<{ version: number }>(
        `INSERT INTO ${def.table} (${names.join(', ')}) VALUES (${params.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING version`,
        params,
      );
      return rows[0].version;
    }
    const sets = def.cols.map(([c], i) => `${c} = $${i + 2}`);
    const params = [rec.id, ...values, doc, expected];
    const rows = await t.query<{ version: number }>(
      `UPDATE ${def.table} SET ${sets.join(', ')}, doc = $${values.length + 2}, version = version + 1, updated_at = now()
       WHERE ${def.key} = $1 AND version = $${values.length + 3} RETURNING version`,
      params,
    );
    if (!rows.length) {
      const exists = await t.query(`SELECT 1 FROM ${def.table} WHERE ${def.key} = $1`, [rec.id]);
      throw new ApiError(409, exists.length
        ? `${def.label} ${rec.id} was changed by someone else. The latest version has been loaded; make your change again.`
        : `${def.label} ${rec.id} no longer exists.`);
    }
    return rows[0].version;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    return dbError(e, col, rec.id);
  }
}

export async function deleteRecord(t: Tx, col: Collection, id: string) {
  const def = TABLES[col];
  try {
    await t.query(`DELETE FROM ${def.table} WHERE ${def.key} = $1`, [id]);
  } catch (e) {
    dbError(e, col, id);
  }
}

/** Reads one record (and locks it until the transaction ends). */
export async function readForUpdate<T>(t: Tx, col: Collection, id: string): Promise<{ doc: T; version: number } | null> {
  const def = TABLES[col];
  const rows = await t.query<{ doc: T; version: number }>(`SELECT doc, version FROM ${def.table} WHERE ${def.key} = $1 FOR UPDATE`, [id]);
  return rows[0] ?? null;
}

/** Inserts many records at once (seeding). */
export async function insertMany(t: Tx, col: Collection, recs: AnyRec[], extra?: { column: string; value: (r: AnyRec) => unknown }) {
  const def = TABLES[col];
  const names = [def.key, ...def.cols.map(([c]) => c), 'doc', ...(extra ? [extra.column] : [])];
  for (let start = 0; start < recs.length; start += 200) {
    const chunk = recs.slice(start, start + 200);
    const params: unknown[] = [];
    const rows = chunk.map((r) => {
      const vals = [r.id, ...def.cols.map(([, get]) => get(r)), JSON.stringify(cleanDoc(r)), ...(extra ? [extra.value(r)] : [])];
      const marks = vals.map((v) => {
        params.push(v);
        return `$${params.length}`;
      });
      return `(${marks.join(', ')})`;
    });
    await t.query(`INSERT INTO ${def.table} (${names.join(', ')}) VALUES ${rows.join(', ')} ON CONFLICT DO NOTHING`, params);
  }
}

/** Every record of a collection with its version, in the table's usual order. */
export async function readAll<T>(col: Collection): Promise<{ doc: T; version: number }[]> {
  const def = TABLES[col];
  return q<{ doc: T; version: number }>(`SELECT doc, version FROM ${def.table} ORDER BY ${def.order}`);
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
