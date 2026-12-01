// Prices, vouchers and order totals: one set of rules shared by the shop (the cart
// and checkout pages) and the API (netlify/functions/api), so the total a shopper
// sees is the total the server charges. Pure functions only: no browser or
// server APIs, so both sides can import this file.
import { CATEGORIES, type Pack } from './products';

export const money = (n: number) => Math.round(n * 100) / 100;
export const isCategoryId = (id: string) => CATEGORIES.some((c) => c.id === id);
const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.name ?? id;
const rm = (n: number) => `RM ${n.toFixed(2)}`;

/** The price fields Ruvia Admin edits on a product. */
export interface AdminPrice { price: number; salePrice?: number | null }

/**
 * The live price after admin edits. A sale price becomes the price and the normal
 * price becomes "compare at"; pack prices keep their ratio to the base price
 * (6 bottles stays the same deal as 1). Null if the admin price isn't usable.
 */
export function livePrices(base: { price: number; packs?: Pack[] } | undefined, a: AdminPrice): { price: number; compareAt?: number; packs?: Pack[] } | null {
  const price = Number(a.salePrice ?? a.price);
  if (!Number.isFinite(price) || price < 0) return null;
  const ratio = base && base.price > 0 ? price / base.price : 1;
  return {
    price,
    compareAt: a.salePrice != null ? Number(a.price) : undefined,
    packs: base?.packs?.map((k) => ({ ...k, price: money(k.price * ratio) })),
  };
}

// ── Vouchers ──────────────────────────────────────────────────────────────
export type VoucherType = 'Percent' | 'Fixed' | 'Free shipping';

/** A voucher as the cart uses it. */
export interface ShopVoucher {
  code: string;
  type: VoucherType;
  value: number;
  minSpend: number;
  appliesTo: string; // 'all' or a category id
  label: string;
}

/** e.g. "10% off your order", "RM 5.00 off Skincare & Beauty items", "Free standard delivery". */
export function voucherLabel(v: Pick<ShopVoucher, 'type' | 'value' | 'minSpend' | 'appliesTo'>) {
  const min = v.minSpend > 0 ? rm(v.minSpend) : '';
  if (v.type === 'Free shipping') return min ? `Free standard delivery on orders over ${min}` : 'Free standard delivery';
  const off = v.type === 'Percent' ? `${v.value}% off` : `${rm(v.value)} off`;
  if (v.appliesTo !== 'all' && isCategoryId(v.appliesTo)) return `${off} ${categoryLabel(v.appliesTo)} items${min ? ` on orders over ${min}` : ''}`;
  return min ? `${off} orders over ${min}` : `${off} your order`;
}

/** A voucher record as Ruvia Admin stores it. */
export interface VoucherRecord {
  code: string;
  type: VoucherType;
  value: number;
  minSpend: number;
  startsAt: string;
  endsAt: string;
  usageLimit: number;
  used: number;
  appliesTo: string;
  active: boolean;
}

/** Is the voucher usable now? Returns the cart's version of it, or why not. */
export function checkVoucherRecord(v: VoucherRecord | undefined, code: string, now = Date.now()): { voucher: ShopVoucher } | { reason: string } {
  const c = code.trim().toUpperCase();
  if (!v) return { reason: 'That code isn’t valid.' };
  if (!v.active) return { reason: `${c} isn’t available any more.` };
  if (Date.parse(v.startsAt) > now) return { reason: `${c} hasn’t started yet.` };
  if (Date.parse(v.endsAt) < now) return { reason: `${c} has expired.` };
  if (v.usageLimit > 0 && v.used >= v.usageLimit) return { reason: `${c} has been fully used.` };
  const voucher = { code: v.code.toUpperCase(), type: v.type, value: Number(v.value) || 0, minSpend: Number(v.minSpend) || 0, appliesTo: v.appliesTo || 'all' };
  return { voucher: { ...voucher, label: voucherLabel(voucher) } };
}

// ── Totals ────────────────────────────────────────────────────────────────
export interface Rates { standard: number; express: number; freeOver: number }
export type Delivery = 'standard' | 'express';

export interface TotalsLine { unit: number; qty: number; category: string; compareAt?: number }

export interface Totals {
  count: number;
  subtotal: number;
  /** Saved against compare-at prices. */
  savings: number;
  /** Taken off by the voucher. */
  discount: number;
  /** Subtotal less the voucher discount. */
  after: number;
  /** Standard delivery fee (0 when free). */
  shipping: number;
  expressFee: number;
  freeByVoucher: boolean;
  toFreeShipping: number;
  points: number;
  /** The code, if the voucher took something off. */
  usedVoucher?: string;
}

/**
 * Cart totals. The voucher takes a percent or fixed amount off the items it covers,
 * or gives free standard delivery, once the minimum spend is met.
 */
export function cartTotals(lines: TotalsLine[], v: ShopVoucher | null, rates: Rates): Totals {
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = money(lines.reduce((n, l) => n + l.unit * l.qty, 0));
  const savings = money(lines.reduce((n, l) => n + (l.compareAt ? (l.compareAt - l.unit) * l.qty : 0), 0));
  const meetsMin = !!v && subtotal >= v.minSpend;
  const covered = v ? lines.filter((l) => v.appliesTo === 'all' || l.category === v.appliesTo).reduce((n, l) => n + l.unit * l.qty, 0) : 0;
  const discount = !v || !meetsMin ? 0 : v.type === 'Percent' ? Math.round(covered * v.value) / 100 : v.type === 'Fixed' ? Math.min(covered, v.value) : 0;
  const after = money(subtotal - discount);
  const freeByVoucher = v?.type === 'Free shipping' && meetsMin;
  const shipping = count === 0 || after >= rates.freeOver || freeByVoucher ? 0 : rates.standard;
  return {
    count,
    subtotal,
    savings,
    discount: money(discount),
    after,
    shipping,
    expressFee: rates.express,
    freeByVoucher,
    toFreeShipping: freeByVoucher ? 0 : Math.max(0, money(rates.freeOver - after)),
    points: Math.floor(after),
    usedVoucher: v && (discount > 0 || freeByVoucher) ? v.code : undefined,
  };
}

/** The delivery fee for the chosen speed. Express is always charged. */
export const deliveryFee = (t: Totals, delivery: Delivery) => (delivery === 'express' ? t.expressFee : t.shipping);
export const orderTotal = (t: Totals, delivery: Delivery) => money(Math.max(0, t.after + deliveryFee(t, delivery)));
