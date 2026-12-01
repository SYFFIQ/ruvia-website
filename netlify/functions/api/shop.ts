// Shop endpoints: the live catalogue, vouchers, customer accounts, checkout and
// order look-up. Prices and totals are always worked out here from the database,
// with the same rules as the cart (src/data/pricing.ts); the browser's numbers
// are never trusted.
import type { AdminProduct, Customer, Order, Settings, Voucher } from '../../../src/admin/types';
import { PRODUCTS, type Product } from '../../../src/data/products';
import { cartTotals, checkVoucherRecord, deliveryFee, livePrices, money, orderTotal, type Delivery, type Rates, type ShopVoucher, type TotalsLine } from '../../../src/data/pricing';
import { checkStaffLogin, clearCookie, currentCustomer, currentStaff, hashPassword, sessionCookie, slowNo, verifyPassword, type CustomerRow } from './auth';
import { newId, q, readForUpdate, tx, writeRecord } from './db';
import { ApiError, email, isoNow, json, password, text } from './http';
import { markFailed, METHOD_LABEL, provider, startStripe, type Method } from './payments';

/** The catalogue as written in products.ts (packs, base prices), by slug. Never changed on the server. */
const BASE = new Map<string, Product>(PRODUCTS.map((p) => [p.slug, p]));

async function rates(): Promise<Rates> {
  const [row] = await q<{ doc: Settings }>(`SELECT doc FROM settings WHERE id = 'store'`);
  const s = row?.doc;
  const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d);
  return { standard: n(s?.shippingStandard, 8), express: n(s?.shippingExpress, 15), freeOver: n(s?.freeShippingThreshold, 80) };
}

// ── Catalogue ───────────────────────────────────────────────────────────────
/** What the shop needs from the database: products (not drafts), stock and delivery fees. */
export async function catalogue() {
  const rows = await q<{ doc: AdminProduct; on_hand: number | null }>(
    `SELECT p.doc, i.on_hand FROM products p LEFT JOIN inventory i ON i.product_id = p.id WHERE p.status <> 'Draft' ORDER BY p.created_at, p.id`,
  );
  const stock: Record<string, number> = {};
  const products = rows.map(({ doc, on_hand }) => {
    if (on_hand !== null) stock[doc.id] = Math.max(0, Number(on_hand));
    const { images: _images, sku: _sku, halal: _halal, createdAt: _created, ...shop } = doc;
    return shop;
  });
  return { products, stock, rates: await rates(), payments: provider() };
}

// ── Vouchers ────────────────────────────────────────────────────────────────
async function findVoucher(code: string): Promise<ShopVoucher> {
  const c = code.trim().toUpperCase();
  if (!c) throw new ApiError(400, 'Enter a code.');
  const [row] = await q<{ doc: Voucher }>(`SELECT doc FROM vouchers WHERE code = $1`, [c]);
  const r = checkVoucherRecord(row?.doc, c);
  if ('reason' in r) throw new ApiError(400, r.reason);
  return r.voucher;
}
export const checkVoucher = async (body: Record<string, unknown>) => ({ voucher: await findVoucher(String(body.code ?? '')) });

// ── Customer accounts ───────────────────────────────────────────────────────
const publicUser = (c: Pick<CustomerRow, 'name' | 'email' | 'rewards_points' | 'doc'>) => {
  const doc = c.doc as unknown as Customer;
  return { name: c.name, email: c.email, points: Number(c.rewards_points), joinedAt: doc.joinedAt, address: doc.addresses?.[0]?.line ?? null };
};

export async function me(req: Request) {
  const c = await currentCustomer(req);
  return { user: c ? publicUser(c) : null };
}

export async function register(body: Record<string, unknown>, url: URL) {
  const name = text(body.name, 'your name', { max: 120 });
  const em = email(body.email);
  const pw = password(body.password, { forNew: true });
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 20) : '';
  if ((await q(`SELECT 1 FROM staff_users WHERE lower(email) = $1`, [em])).length) throw new ApiError(409, 'This email belongs to a staff account. Log in instead.');
  const hash = await hashPassword(pw);
  const row = await tx(async (t) => {
    const [existing] = await t.query<{ id: string; password_hash: string | null }>(`SELECT id, password_hash FROM customers WHERE lower(email) = $1 FOR UPDATE`, [em]);
    if (existing?.password_hash) throw new ApiError(409, 'An account with this email already exists. Log in instead.');
    let customer: Customer;
    if (existing) {
      // Someone who ordered as a guest: their orders and points come with them.
      const c = (await readForUpdate<Customer>(t, 'customers', existing.id))!;
      if (c.doc.status !== 'Active') throw new ApiError(403, 'We can’t open an account for this email. Contact us for help.');
      customer = { ...c.doc, name, rewardsPoints: c.doc.rewardsPoints + 50 };
      await writeRecord(t, 'customers', customer, c.version);
    } else {
      customer = { id: newId('c'), name, email: em, phone, addresses: [], rewardsPoints: 50, status: 'Active', joinedAt: isoNow() };
      await writeRecord(t, 'customers', customer, null);
    }
    await t.query(`UPDATE customers SET password_hash = $2 WHERE id = $1`, [customer.id, hash]);
    return { name: customer.name, email: customer.email, rewards_points: customer.rewardsPoints, doc: customer as unknown as Record<string, unknown> };
  });
  const id = (row.doc as unknown as Customer).id;
  return json({ user: publicUser(row) }, 201, { 'Set-Cookie': await sessionCookie(url, 'customer', id, hash) });
}

/** One log-in form for shoppers and staff; staff are signed in to Ruvia Admin instead. */
export async function login(body: Record<string, unknown>, url: URL) {
  const em = email(body.email);
  const pw = password(body.password);
  const [c] = await q<CustomerRow>(`SELECT id, name, email, status, rewards_points, password_hash, doc FROM customers WHERE lower(email) = $1`, [em]);
  if (c?.password_hash) {
    if (!(await verifyPassword(pw, c.password_hash))) throw new ApiError(401, 'That email and password don’t match.');
    if (c.status !== 'Active') throw new ApiError(403, 'This account is blocked. Contact us for help.');
    return json({ user: publicUser(c) }, 200, { 'Set-Cookie': await sessionCookie(url, 'customer', c.id, c.password_hash) });
  }
  const staff = await checkStaffLogin(em, pw);
  if (staff && 'staff' in staff) {
    await q(`UPDATE staff_users SET last_sign_in = now(), doc = jsonb_set(doc, '{lastSignIn}', to_jsonb($2::text)) WHERE id = $1`, [staff.staff.id, isoNow()]);
    await q(`INSERT INTO activity_log (id, user_id, action, entity, entity_id, summary) VALUES ($1, $2, 'Signed in', 'Admin user', $2, $3)`, [newId('log'), staff.staff.id, `${staff.staff.name} (from the shop’s Log in page)`]);
    return json({ staff: true }, 200, { 'Set-Cookie': await sessionCookie(url, 'staff', staff.staff.id, staff.hash) });
  }
  if (staff) throw new ApiError(401, staff.reason);
  await slowNo();
  throw new ApiError(401, c ? 'This email has guest orders but no account yet. Create an account with it below.' : 'That email and password don’t match.');
}

export const logout = (url: URL) => json({ ok: true }, 200, { 'Set-Cookie': clearCookie(url, 'customer') });

export async function accountOrders(req: Request) {
  const c = await currentCustomer(req);
  if (!c) throw new ApiError(401, 'Log in to see your orders.');
  const rows = await q<{ doc: Order }>(`SELECT doc FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 50`, [c.id]);
  return {
    orders: rows.map(({ doc: o }) => ({
      number: o.id,
      date: o.createdAt,
      items: o.items.map((i) => ({ slug: i.productId, name: i.name, qty: i.qty })),
      total: o.total,
      status: o.fulfilmentStatus,
      paid: o.paymentStatus === 'Paid',
      tracking: o.tracking ?? null,
    })),
  };
}

// ── Checkout ────────────────────────────────────────────────────────────────
const STATES = ['Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Penang', 'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu'];
const METHODS: Method[] = ['card', 'fpx', 'grabpay'];

interface CheckoutBody {
  lines?: { slug?: unknown; pack?: unknown; qty?: unknown }[];
  voucher?: unknown;
  delivery?: unknown;
  method?: unknown;
  contact?: { name?: unknown; email?: unknown; phone?: unknown };
  address?: { line?: unknown; postcode?: unknown; city?: unknown; state?: unknown };
}

const token = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');

export async function checkout(req: Request, body: CheckoutBody, url: URL) {
  // 1. Check what was sent.
  const raw = Array.isArray(body.lines) ? body.lines : [];
  if (!raw.length) throw new ApiError(400, 'Your cart is empty.');
  if (raw.length > 50) throw new ApiError(400, 'That’s too many lines for one order.');
  const lines = raw.map((l) => ({ slug: String(l.slug ?? ''), pack: l.pack ? String(l.pack) : undefined, qty: Number(l.qty) }));
  if (lines.some((l) => !l.slug || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > 99)) throw new ApiError(400, 'Check the quantities in your cart.');
  const delivery: Delivery = body.delivery === 'express' ? 'express' : 'standard';
  const method = METHODS.includes(body.method as Method) ? (body.method as Method) : 'card';
  const name = text(body.contact?.name, 'the name for delivery', { max: 120 });
  const em = email(body.contact?.email);
  const phone = text(body.contact?.phone, 'a mobile number', { max: 20 });
  if (!/^(\+?6?0)?1[0-9]{8,9}$/.test(phone.replace(/[\s-]/g, ''))) throw new ApiError(400, 'Enter a Malaysian mobile number, like 0123456789.');
  const street = text(body.address?.line, 'a street address', { max: 200 });
  const postcode = text(body.address?.postcode, 'a postcode', { max: 5 });
  if (!/^[0-9]{5}$/.test(postcode)) throw new ApiError(400, 'Postcodes have 5 digits.');
  const city = text(body.address?.city, 'a city', { max: 80 });
  const state = String(body.address?.state ?? '');
  if (!STATES.includes(state)) throw new ApiError(400, 'Choose a state.');
  const address = `${street}, ${postcode} ${city}, ${state}`;

  // 2. Price every line from the database.
  const slugs = [...new Set(lines.map((l) => l.slug))];
  const rows = await q<{ doc: AdminProduct; on_hand: number | null }>(
    `SELECT p.doc, i.on_hand FROM products p LEFT JOIN inventory i ON i.product_id = p.id WHERE p.slug = ANY($1) OR p.id = ANY($1)`,
    [slugs],
  );
  const bySlug = new Map(rows.flatMap((r) => [[r.doc.slug, r], [r.doc.id, r]] as const));
  const priced: (TotalsLine & { productId: string; name: string; pack?: string })[] = [];
  const wanted = new Map<string, number>();
  for (const l of lines) {
    const row = bySlug.get(l.slug);
    if (!row || row.doc.status !== 'Active') throw new ApiError(409, `${row?.doc.name ?? 'One of your items'} isn’t on sale any more. Remove it from your cart.`);
    const p = row.doc;
    const base = BASE.get(p.slug) ?? BASE.get(p.id);
    const live = livePrices(base, p);
    if (!live) throw new ApiError(409, `${p.name} can’t be bought right now.`);
    const pack = l.pack ? live.packs?.find((k) => k.id === l.pack) : undefined;
    if (l.pack && live.packs?.length && !pack) throw new ApiError(400, `Choose a size for ${p.name}.`);
    wanted.set(p.id, (wanted.get(p.id) ?? 0) + l.qty);
    priced.push({ productId: p.id, name: p.name, pack: pack?.label, unit: pack?.price ?? live.price, qty: l.qty, category: p.categoryId, compareAt: live.compareAt });
  }
  for (const [id, n] of wanted) {
    const row = bySlug.get(id)!;
    if (row.on_hand !== null && n > Number(row.on_hand))
      throw new ApiError(409, Number(row.on_hand) <= 0 ? `${row.doc.name} is out of stock.` : `Only ${row.on_hand} of ${row.doc.name} left. Lower the quantity in your cart.`);
  }
  // Below the voucher's minimum spend it simply takes nothing off, as in the cart.
  const voucher = typeof body.voucher === 'string' && body.voucher.trim() ? await findVoucher(body.voucher) : null;
  const t = cartTotals(priced, voucher, await rates());
  const total = orderTotal(t, delivery);

  // Tidy up: shop orders left unpaid for 2 hours are cancelled (Stripe's page expired after 31 minutes).
  const stale = await q<{ id: string }>(
    `SELECT id FROM orders WHERE source = 'shop' AND payment_status = 'Unpaid' AND fulfilment_status = 'Pending' AND created_at < now() - interval '2 hours' ORDER BY created_at LIMIT 10`,
  );
  for (const s of stale) await markFailed(s.id, 'cancelled', 'Not paid within 2 hours');

  // 3. Save the customer (a guest is matched by email), the order and its pending payment.
  const signedIn = await currentCustomer(req);
  const access = token();
  const via = provider();
  const order = await tx(async (x) => {
    let customerId: string;
    if (signedIn) {
      customerId = signedIn.id;
      // The first delivery address (and phone) is saved to the account.
      const c = await readForUpdate<Customer>(x, 'customers', customerId);
      if (c && (!c.doc.addresses?.length || !c.doc.phone))
        await writeRecord(x, 'customers', { ...c.doc, phone: c.doc.phone || phone, addresses: c.doc.addresses?.length ? c.doc.addresses : [{ label: 'Delivery', line: address }] }, c.version);
    } else {
      const [found] = await x.query<{ id: string; status: string }>(`SELECT id, status FROM customers WHERE lower(email) = $1`, [em]);
      if (found && found.status !== 'Active') throw new ApiError(403, 'We can’t take orders for this email. Contact us for help.');
      customerId = found?.id ?? newId('c');
      if (!found)
        await writeRecord(x, 'customers', { id: customerId, name, email: em, phone, addresses: [{ label: 'Delivery', line: address }], rewardsPoints: 0, status: 'Active', joinedAt: isoNow() } satisfies Customer, null);
    }
    const at = isoNow();
    const o: Order = {
      id: '',
      customerId,
      items: priced.map((l) => ({ productId: l.productId, name: l.pack ? `${l.name} (${l.pack})` : l.name, pack: l.pack, qty: l.qty, unitPrice: l.unit })),
      subtotal: t.subtotal,
      discount: t.discount,
      voucherCode: t.usedVoucher,
      shipping: deliveryFee(t, delivery),
      sst: 0,
      total,
      paymentStatus: 'Unpaid',
      fulfilmentStatus: 'Pending',
      notes: `${delivery === 'express' ? 'Express' : 'Standard'} delivery.`,
      channel: 'Online',
      source: 'shop',
      timeline: [{ at, text: 'Order placed on the shop, waiting for payment', by: 'Shopper' }],
      createdAt: at,
      shipTo: { name, email: em, phone, address },
      delivery,
      paymentMethod: METHOD_LABEL[method],
      points: t.points,
      savings: t.savings,
    };
    // Order numbers are random (RV-100000 to RV-999999); try again on the rare clash.
    for (let i = 0; ; i++) {
      o.id = `RV-${100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)}`;
      if (!(await x.query(`SELECT 1 FROM orders WHERE id = $1`, [o.id])).length) break;
      if (i > 8) throw new Error('No free order number');
    }
    await writeRecord(x, 'orders', o, null);
    await x.query(`UPDATE orders SET access_token = $2 WHERE id = $1`, [o.id, access]);
    await x.query(`INSERT INTO payments (id, order_id, provider, method, amount, status) VALUES ($1, $2, $3, $4, $5, 'pending')`, [newId('pay'), o.id, via, method, total]);
    return o;
  });

  // 4. Hand over to the payment step.
  if (via === 'stripe') {
    try {
      return { order: { number: order.id, token: access }, next: { kind: 'redirect', url: await startStripe(order, method, url.origin, access) } };
    } catch (e) {
      console.error(e);
      await q(`UPDATE payments SET status = 'failed', detail = 'Could not reach Stripe', updated_at = now() WHERE order_id = $1`, [order.id]);
      throw new ApiError(502, 'We couldn’t reach the payment service. Nothing was charged; try again in a moment.');
    }
  }
  return { order: { number: order.id, token: access }, next: { kind: 'sandbox', total, method } };
}

// ── Order look-up (confirmation page) ───────────────────────────────────────
export async function orderView(req: Request, id: string, url: URL) {
  const [row] = await q<{ doc: Order; access_token: string | null; customer_id: string | null }>(`SELECT doc, access_token, customer_id FROM orders WHERE id = $1`, [id]);
  const t = url.searchParams.get('t');
  let allowed = !!row && !!t && row.access_token === t;
  if (row && !allowed) {
    const c = await currentCustomer(req);
    allowed = !!c && c.id === row.customer_id;
  }
  if (row && !allowed) allowed = !!(await currentStaff(req));
  if (!row || !allowed) throw new ApiError(404, 'We couldn’t find that order.');
  const o = row.doc;
  return {
    order: {
      number: o.id,
      date: o.createdAt,
      status: o.paymentStatus === 'Paid' ? 'paid' : o.fulfilmentStatus === 'Cancelled' ? 'failed' : 'pending',
      lines: o.items.map((i) => ({ slug: i.productId, name: i.name, qty: i.qty, price: i.unitPrice })),
      subtotal: o.subtotal,
      savings: money((o.savings ?? 0) + o.discount),
      shipping: o.shipping,
      total: o.total,
      points: o.points ?? 0,
      name: o.shipTo?.name ?? '',
      email: o.shipTo?.email ?? '',
      address: o.shipTo?.address ?? '',
      delivery: o.delivery ?? 'standard',
      payment: o.paymentMethod ?? '',
      voucher: o.voucherCode,
      cancelReason: o.cancelReason ?? null,
    },
  };
}
