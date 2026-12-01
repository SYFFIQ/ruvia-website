// First run: fills an empty database with the catalogue (from the shop's own data),
// the four staff accounts, settings, and sample customers, orders, reviews and
// lucky draws. Super Admins can remove the samples (or put them back) in Settings.
// Products added or reworded in products.ts later reach older databases once (updateCatalogue).
import { seed } from '../../../src/admin/seed';
import type { AdminProduct, DB } from '../../../src/admin/types';
import { hashPassword } from './auth';
import { insertMany, newId, q, readForUpdate, tx, writeRecord, type Tx } from './db';
import { ApiError, env } from './http';

let ready: Promise<void> | null = null;

/** Seeds once per database; later calls return straight away. */
export const ensureReady = () =>
  (ready ??= seedIfEmpty().then(updateCatalogue).catch((e) => {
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

/**
 * Catalogue changes made in products.ts after the first databases were seeded. Each
 * one is applied to an older database once (marked in app_meta) and logged as System
 * in the activity log; a database seeded since already has it.
 *
 * ADDED_LATER: new products, put in with their opening stock. If staff delete one in
 *   Ruvia Admin, it stays deleted.
 * REWORDED: products whose wording changed (to match the real packs). Only fields that
 *   still have the old seeded wording are updated: anything staff edited is kept.
 */
const ADDED_LATER = ['gac-radiance-moisturiser'];

type Wording = Pick<AdminProduct, 'name' | 'description' | 'ingredients' | 'nutrients'>;
const REWORDED: { id: string; was: Wording }[] = [
  {
    id: 'revitalizing-anti-aging-serum',
    was: {
      name: 'Revitalizing Anti-Aging Serum',
      description: 'A lightweight facial serum with Gac lycopene and Vitamin E to support firmer-looking skin.\n\nTwo drops at night, pressed in after cleansing.',
      ingredients: 'Aqua, Gac aril extract, squalane, tocopherol (vitamin E), hyaluronic acid.',
      nutrients: 'Lycopene helps neutralise free radicals; Vitamin E for moisture; Fragrance-free',
    },
  },
  {
    id: 'spf-50-sunscreen',
    was: {
      name: 'SPF 50+ Sunscreen',
      description: 'A lightweight mineral sunscreen with SPF 50+ and Gac lycopene. Leaves no white cast on most skin tones.\n\nMade for Malaysian heat: it dries quickly and stays put through humidity.',
      ingredients: 'Zinc oxide, titanium dioxide, Gac seed oil, lycopene, aloe vera, vitamin E.',
      nutrients: 'SPF 50+ broad-spectrum; Lycopene for free-radical defence; No white cast',
    },
  },
];

const FIELD_LABEL: Record<keyof Wording, string> = { name: 'name', description: 'description', ingredients: 'ingredients', nutrients: 'benefits' };

async function updateCatalogue() {
  const keys = [...ADDED_LATER.map((id) => `added:${id}`), ...REWORDED.map((r) => `reworded:${r.id}`)];
  const done = new Set((await q<{ key: string }>(`SELECT key FROM app_meta WHERE key = ANY($1)`, [keys])).map((r) => r.key));
  if (keys.every((k) => done.has(k))) return;
  const db = seed();
  const now = new Date().toISOString();
  const log = (t: Tx, id: string, action: string, summary: string) =>
    t.query(`INSERT INTO activity_log (id, user_id, action, entity, entity_id, summary) VALUES ($1, 'system', $2, 'Product', $3, $4)`, [newId('log'), action, id, summary]);

  // One change at a time, each in its own transaction that first claims its key.
  const apply = async (key: string, change: (t: Tx) => Promise<void>) => {
    if (done.has(key)) return;
    try {
      await tx(async (t) => {
        const claimed = await t.query(`INSERT INTO app_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key`, [key, now]);
        if (claimed.length) await change(t); // otherwise another request got here first
      });
    } catch (e) {
      // e.g. the product's category was deleted: the shop keeps working, and it is tried again on the next start.
      console.warn(`Catalogue update ${key} not applied:`, e);
    }
  };

  for (const id of ADDED_LATER) {
    const product = db.products.find((p) => p.id === id);
    if (!product) continue;
    await apply(`added:${id}`, async (t) => {
      await insertMany(t, 'products', [{ ...product, createdAt: now }]);
      // Skipped if staff already made a product with this slug: theirs stays.
      if (!(await t.query(`SELECT 1 FROM products WHERE id = $1`, [id])).length) return;
      await insertMany(t, 'inventory', db.inventory.filter((i) => i.productId === id));
      await log(t, id, 'Created', `${product.name}: added to the catalogue`);
    });
  }

  for (const { id, was } of REWORDED) {
    const wording = db.products.find((p) => p.id === id);
    if (!wording) continue;
    await apply(`reworded:${id}`, async (t) => {
      const current = await readForUpdate<AdminProduct>(t, 'products', id);
      if (!current) return; // deleted in the admin
      const fields = (Object.keys(was) as (keyof Wording)[]).filter((k) => current.doc[k] === was[k] && wording[k] !== was[k]);
      if (!fields.length) return; // staff already changed them
      const next = { ...current.doc };
      for (const k of fields) next[k] = wording[k];
      await writeRecord(t, 'products', next, current.version);
      await log(t, id, 'Updated', `${next.name}: ${fields.map((k) => FIELD_LABEL[k]).join(', ')} updated to match the pack`);
    });
  }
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
