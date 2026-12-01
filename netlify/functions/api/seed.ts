// First run: fills an empty database with the catalogue (from the shop's own data),
// the four staff accounts, settings, and sample customers, orders, reviews and
// lucky draws. Super Admins can remove the samples (or put them back) in Settings.
import { seed } from '../../../src/admin/seed';
import type { DB } from '../../../src/admin/types';
import { hashPassword } from './auth';
import { insertMany, q, tx, type Tx } from './db';
import { ApiError, env } from './http';

let ready: Promise<void> | null = null;

/** Seeds once per database; later calls return straight away. */
export const ensureReady = () =>
  (ready ??= seedIfEmpty().catch((e) => {
    ready = null;
    if ((e as { code?: string }).code === '42P01')
      throw new ApiError(503, 'The database has no tables yet. On Netlify they are created on deploy; locally, restart `npm run dev` (see README).');
    throw e;
  }));

async function seedIfEmpty() {
  if ((await q(`SELECT 1 FROM app_meta WHERE key = 'seeded'`)).length) return;
  const seedPw = env('ADMIN_SEED_PASSWORD');
  const staffHash = seedPw ? await hashPassword(seedPw) : null;
  await tx(async (t) => {
    // The first request to get here does the seeding; any other waits, then skips.
    const claimed = await t.query(`INSERT INTO app_meta (key, value) VALUES ('seeded', $1) ON CONFLICT (key) DO NOTHING RETURNING key`, [new Date().toISOString()]);
    if (!claimed.length) return;
    const db = seed();
    await insertMany(t, 'categories', db.categories);
    await insertMany(t, 'products', db.products);
    await insertMany(t, 'inventory', db.inventory);
    await insertMany(t, 'vouchers', db.vouchers);
    await insertMany(t, 'content', db.content);
    await insertMany(t, 'users', db.users, { column: 'password_hash', value: () => staffHash });
    await t.query(`INSERT INTO settings (id, doc) VALUES ('store', $1) ON CONFLICT (id) DO NOTHING`, [JSON.stringify(db.settings)]);
    await insertSamples(t, db);
  });
}

async function insertSamples(t: Tx, db: DB) {
  await insertMany(t, 'customers', db.customers);
  await insertMany(t, 'orders', db.orders);
  await insertMany(t, 'reviews', db.reviews);
  await insertMany(t, 'draws', db.draws);
}

const SAMPLE_CUSTOMER = `id ~ '^c-[0-9]{3}$'`;
const SAMPLE_REVIEW = `id ~ '^r-[0-9]{3}$'`;
const SAMPLE_DRAWS = `id IN ('d-000', 'd-001')`;

/** How many sample records are in the database. */
export async function sampleCount() {
  const [r] = await q<{ n: string }>(
    `SELECT (SELECT count(*) FROM orders WHERE source = 'sample') + (SELECT count(*) FROM customers WHERE ${SAMPLE_CUSTOMER})
          + (SELECT count(*) FROM reviews WHERE ${SAMPLE_REVIEW}) + (SELECT count(*) FROM lucky_draws WHERE ${SAMPLE_DRAWS}) AS n`,
  );
  return Number(r.n);
}

/** Removes the sample orders, reviews, lucky draws and customers (keeping any customer with a real order or an account). */
export async function removeSamples() {
  await tx(async (t) => {
    await t.query(`DELETE FROM reviews WHERE ${SAMPLE_REVIEW}`);
    await t.query(`DELETE FROM orders WHERE source = 'sample'`);
    await t.query(`DELETE FROM lucky_draws WHERE ${SAMPLE_DRAWS}`);
    await t.query(
      `DELETE FROM customers c WHERE ${SAMPLE_CUSTOMER} AND c.password_hash IS NULL
         AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)
         AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.customer_id = c.id)`,
    );
  });
}

/** Puts the sample set back (records that still exist are left as they are). */
export async function addSamples() {
  await tx(async (t) => {
    const db = seed();
    await insertMany(t, 'customers', db.customers);
    // Skip anything pointing at a customer or product that isn't there (an email taken since, a deleted product).
    const customers = new Set((await t.query<{ id: string }>(`SELECT id FROM customers WHERE ${SAMPLE_CUSTOMER}`)).map((r) => r.id));
    const products = new Set((await t.query<{ id: string }>(`SELECT id FROM products`)).map((r) => r.id));
    await insertMany(t, 'orders', db.orders.filter((o) => customers.has(o.customerId)));
    await insertMany(t, 'reviews', db.reviews.filter((r) => customers.has(r.customerId) && products.has(r.productId)));
    await insertMany(t, 'draws', db.draws);
  });
}
