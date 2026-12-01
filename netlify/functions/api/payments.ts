// Payments, in test mode only: no real money moves.
//
// - Stripe Checkout when STRIPE_SECRET_KEY holds a Stripe *test* key (sk_test_...).
//   The shopper pays on Stripe's page (test cards, FPX and GrabPay test pages) and
//   comes back to /api/payments/stripe/return, which checks the payment with Stripe.
//   An optional webhook (STRIPE_WEBHOOK_SECRET) catches payments that finish later.
// - Otherwise the built-in test gateway: the checkout page shows Approve / Decline.
//
// markPaid is the one place an order becomes paid: stock goes down, the voucher
// use and the customer's points are counted, all in one transaction.
import type { Customer, InventoryItem, Order, Voucher } from '../../../src/admin/types';
import { money } from '../../../src/data/pricing';
import { newId, q, readForUpdate, tx, writeRecord, type Tx } from './db';
import { ApiError, env, isoNow, redirect } from './http';

export type Method = 'card' | 'fpx' | 'grabpay';
export const METHOD_LABEL: Record<Method, string> = { card: 'Card', fpx: 'FPX online banking', grabpay: 'GrabPay' };

/** The Stripe key, only if it's a test key. A live key is refused so this stays a sandbox. */
export function stripeKey(): string | null {
  const k = env('STRIPE_SECRET_KEY');
  if (!k) return null;
  if (!/^(sk|rk)_test_/.test(k)) {
    console.error('STRIPE_SECRET_KEY is not a test key, so Stripe is off. Use a key that starts with sk_test_.');
    return null;
  }
  return k;
}
export const provider = () => (stripeKey() ? 'stripe' : 'sandbox') as 'stripe' | 'sandbox';

async function stripe<T>(path: string, form?: Record<string, string>): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: form ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${stripeKey()}`, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const data = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${data.error?.message ?? 'request failed'}`);
  return data;
}

interface StripeSession { id: string; url: string; status: 'open' | 'complete' | 'expired'; payment_status: 'paid' | 'unpaid' | 'no_payment_required'; metadata?: Record<string, string>; payment_method_types?: string[] }

/** Starts a Stripe Checkout Session for the order and returns where to send the shopper. */
export async function startStripe(order: Order, method: Method, origin: string, token: string): Promise<string> {
  const items = order.items.map((i) => `${i.qty} × ${i.name}`).join(', ');
  const form: Record<string, string> = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'myr',
    'line_items[0][price_data][unit_amount]': String(Math.round(order.total * 100)),
    'line_items[0][price_data][product_data][name]': `Ruvia order ${order.id}`,
    'line_items[0][price_data][product_data][description]': items.slice(0, 480),
    customer_email: order.shipTo?.email ?? '',
    client_reference_id: order.id,
    'metadata[order_id]': order.id,
    expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60),
    success_url: `${origin}/api/payments/stripe/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/api/payments/stripe/return?cancelled=1&order=${encodeURIComponent(order.id)}&t=${encodeURIComponent(token)}`,
  };
  let session: StripeSession;
  try {
    // Ask for the method the shopper picked; if the Stripe account hasn't turned it on, let Stripe offer what it has.
    session = await stripe<StripeSession>('checkout/sessions', { ...form, 'payment_method_types[0]': method });
  } catch (e) {
    console.warn(String(e), '(retrying with the methods turned on in the Stripe Dashboard)');
    session = await stripe<StripeSession>('checkout/sessions', form);
  }
  await q(`UPDATE payments SET provider_ref = $2, updated_at = now() WHERE order_id = $1 AND status = 'pending'`, [order.id, session.id]);
  return session.url;
}

/** The method used, when the session allowed only one (else the shopper's choice stands). */
const onlyMethod = (s: StripeSession) => (s.payment_method_types?.length === 1 ? s.payment_method_types[0] : undefined);

const confirmationUrl = (origin: string, id: string, token: string) => `${origin}/#/order-confirmation?order=${encodeURIComponent(id)}&t=${encodeURIComponent(token)}`;

/** Stripe sends the shopper back here after paying (or cancelling). */
export async function stripeReturn(url: URL): Promise<Response> {
  if (!stripeKey()) throw new ApiError(404, 'Stripe isn’t set up.');
  if (url.searchParams.get('cancelled')) {
    const id = url.searchParams.get('order') ?? '';
    const [row] = await q<{ access_token: string; provider_ref: string | null }>(
      `SELECT o.access_token, p.provider_ref FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE o.id = $1 ORDER BY p.created_at DESC LIMIT 1`,
      [id],
    );
    if (row && row.access_token === url.searchParams.get('t')) {
      if (row.provider_ref) await stripe(`checkout/sessions/${row.provider_ref}/expire`, {}).catch(() => undefined);
      await markFailed(id, 'cancelled', 'Payment cancelled on the payment page');
    }
    return redirect(`${url.origin}/#/checkout?payment=cancelled`);
  }
  const sessionId = url.searchParams.get('session_id') ?? '';
  if (!/^cs_test_[A-Za-z0-9_]+$/.test(sessionId)) throw new ApiError(400, 'That payment link isn’t valid.');
  const s = await stripe<StripeSession>(`checkout/sessions/${sessionId}`);
  const id = s.metadata?.order_id ?? '';
  const [row] = await q<{ access_token: string }>(`SELECT access_token FROM orders WHERE id = $1`, [id]);
  if (!row) throw new ApiError(404, 'We couldn’t find that order.');
  if (s.payment_status === 'paid') await markPaid(id, { ref: s.id, method: onlyMethod(s) });
  // Not paid yet (a bank transfer still going through): the confirmation page shows it as pending.
  return redirect(confirmationUrl(url.origin, id, row.access_token));
}

// ── Stripe webhook (optional) ───────────────────────────────────────────────
async function validSignature(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`)));
  const hex = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  const sigs = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  return sigs.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

export async function stripeWebhook(req: Request): Promise<Response> {
  const secret = env('STRIPE_WEBHOOK_SECRET');
  if (!secret || !stripeKey()) throw new ApiError(404, 'Stripe webhooks aren’t set up.');
  const payload = await req.text();
  if (!(await validSignature(payload, req.headers.get('stripe-signature') ?? '', secret))) throw new ApiError(400, 'Bad signature.');
  const event = JSON.parse(payload) as { type: string; data: { object: StripeSession } };
  const s = event.data.object;
  const id = s.metadata?.order_id;
  if (id) {
    if ((event.type === 'checkout.session.completed' && s.payment_status === 'paid') || event.type === 'checkout.session.async_payment_succeeded')
      await markPaid(id, { ref: s.id, method: onlyMethod(s) });
    else if (event.type === 'checkout.session.async_payment_failed') await markFailed(id, 'failed', 'The bank declined the payment');
    else if (event.type === 'checkout.session.expired') await markFailed(id, 'cancelled', 'Payment page expired');
  }
  return new Response('ok');
}

// ── Built-in test gateway ───────────────────────────────────────────────────
export async function sandboxPay(id: string, token: unknown, outcome: unknown, bank?: unknown): Promise<{ status: 'paid' | 'failed' | 'cancelled' }> {
  if (stripeKey()) throw new ApiError(400, 'This store takes payments through Stripe.');
  const [row] = await q<{ access_token: string; provider: string }>(
    `SELECT o.access_token, p.provider FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.id = $1 ORDER BY p.created_at DESC LIMIT 1`,
    [id],
  );
  if (!row || row.access_token !== token || row.provider !== 'sandbox') throw new ApiError(404, 'We couldn’t find that payment.');
  if (outcome === 'approve') {
    await markPaid(id, { ref: null, label: typeof bank === 'string' && bank ? `FPX (${bank.slice(0, 40)})` : undefined });
    return { status: 'paid' };
  }
  if (outcome === 'decline') {
    await markFailed(id, 'failed', 'Declined on the test gateway');
    return { status: 'failed' };
  }
  await markFailed(id, 'cancelled', 'Payment cancelled');
  return { status: 'cancelled' };
}

// ── Paid / failed ───────────────────────────────────────────────────────────
const STRIPE_METHOD: Record<string, string> = { card: 'Card', fpx: 'FPX online banking', grabpay: 'GrabPay' };

/** Marks an order paid, once: stock down, voucher use and points counted, all together. */
export async function markPaid(id: string, pay: { ref: string | null; method?: string; label?: string }) {
  await tx(async (t) => {
    const o = await readForUpdate<Order>(t, 'orders', id);
    if (!o || o.doc.paymentStatus === 'Paid') return;
    const order = o.doc;
    const at = isoNow();
    const wasCancelled = order.fulfilmentStatus === 'Cancelled';
    const methodLabel = pay.label || (pay.method && STRIPE_METHOD[pay.method]) || order.paymentMethod;
    order.paymentStatus = 'Paid';
    order.fulfilmentStatus = 'Paid';
    order.paymentMethod = methodLabel;
    delete order.cancelReason;
    order.timeline = [
      ...order.timeline,
      { at, text: `Payment received${methodLabel ? ` (${methodLabel})` : ''}${wasCancelled ? '. It arrived after the order was cancelled: check before packing' : ''}`, by: 'Payment' },
    ];
    await writeRecord(t, 'orders', order, o.version);
    await takeStock(t, order, at);
    if (order.voucherCode) await countVoucher(t, order.voucherCode);
    if (order.customerId && order.points) await addPoints(t, order.customerId, order.points);
    await t.query(`UPDATE payments SET status = 'paid', provider_ref = COALESCE($2, provider_ref), detail = $3, updated_at = now() WHERE order_id = $1 AND status <> 'paid'`, [id, pay.ref, methodLabel ?? '']);
    await t.query(`INSERT INTO activity_log (id, user_id, action, entity, entity_id, summary) VALUES ($1, 'shop', 'Created', 'Order', $2, $3)`, [
      newId('log'),
      id,
      `${id} paid on the shop (RM ${money(order.total).toFixed(2)})`,
    ]);
  });
}

async function takeStock(t: Tx, order: Order, at: string) {
  const qty = new Map<string, number>();
  for (const i of order.items) qty.set(i.productId, (qty.get(i.productId) ?? 0) + i.qty);
  for (const productId of [...qty.keys()].sort()) {
    const inv = await readForUpdate<InventoryItem>(t, 'inventory', productId);
    if (!inv) continue;
    const n = qty.get(productId)!;
    const item: InventoryItem = {
      ...inv.doc,
      onHand: inv.doc.onHand - n,
      adjustments: [{ id: newId('adj'), type: 'Sale', qty: -n, note: `Shop order ${order.id}`, by: 'Shop', at }, ...inv.doc.adjustments],
    };
    await writeRecord(t, 'inventory', item, inv.version);
  }
}

async function countVoucher(t: Tx, code: string) {
  const [v] = await t.query<{ doc: Voucher; version: number }>(`SELECT doc, version FROM vouchers WHERE code = $1 FOR UPDATE`, [code.toUpperCase()]);
  if (v) await writeRecord(t, 'vouchers', { ...v.doc, used: v.doc.used + 1 }, v.version);
}

async function addPoints(t: Tx, customerId: string, points: number) {
  const c = await readForUpdate<Customer>(t, 'customers', customerId);
  if (c) await writeRecord(t, 'customers', { ...c.doc, rewardsPoints: c.doc.rewardsPoints + points }, c.version);
}

/** A payment that failed or was cancelled: the order is cancelled (unless it was paid meanwhile). */
export async function markFailed(id: string, status: 'failed' | 'cancelled', reason: string) {
  await tx(async (t) => {
    const o = await readForUpdate<Order>(t, 'orders', id);
    if (!o || o.doc.paymentStatus === 'Paid' || o.doc.fulfilmentStatus === 'Cancelled') return;
    const order: Order = {
      ...o.doc,
      fulfilmentStatus: 'Cancelled',
      cancelReason: reason,
      timeline: [...o.doc.timeline, { at: isoNow(), text: `Cancelled: ${reason.toLowerCase()}`, by: 'Payment' }],
    };
    await writeRecord(t, 'orders', order, o.version);
    await t.query(`UPDATE payments SET status = $2, detail = $3, updated_at = now() WHERE order_id = $1 AND status = 'pending'`, [id, status, reason]);
  });
}
