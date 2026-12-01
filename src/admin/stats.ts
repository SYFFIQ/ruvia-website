// Sales figures for the dashboard and Reports, worked out from the sample orders.
import type { DB, Order } from './types';

const DAY = 86_400_000;
export type RangeId = 'today' | '7' | '30' | '90' | 'custom';
export interface Range { from: number; to: number; label: string }

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function rangeFor(id: RangeId, fromStr?: string, toStr?: string, now = Date.now()): Range {
  const end = startOfDay(now) + DAY - 1;
  if (id === 'custom' && fromStr && toStr) {
    const f = new Date(`${fromStr}T00:00:00`).getTime();
    const t = new Date(`${toStr}T23:59:59`).getTime();
    if (!Number.isNaN(f) && !Number.isNaN(t) && f <= t) return { from: f, to: t, label: 'the chosen dates' };
  }
  const days = id === 'today' ? 1 : id === 'custom' ? 30 : Number(id);
  return { from: end - days * DAY + 1, to: end, label: id === 'today' ? 'today' : `the last ${days} days` };
}

// Cancelled orders don't count, nor do shop orders still waiting for payment.
const counts = (o: Order) => o.fulfilmentStatus !== 'Cancelled' && !(o.source === 'shop' && o.paymentStatus === 'Unpaid');
export const ordersIn = (db: DB, r: Range) => db.orders.filter((o) => {
  const t = new Date(o.createdAt).getTime();
  return t >= r.from && t <= r.to;
});

export function kpis(db: DB, r: Range) {
  const len = r.to - r.from + 1;
  const prev = { from: r.from - len, to: r.from - 1, label: '' };
  const calc = (rr: Range) => {
    const list = ordersIn(db, rr).filter(counts);
    const revenue = list.reduce((n, o) => n + o.total, 0);
    const firsts = new Map<string, number>();
    for (const o of db.orders.filter(counts)) {
      const t = new Date(o.createdAt).getTime();
      if (!firsts.has(o.customerId) || t < firsts.get(o.customerId)!) firsts.set(o.customerId, t);
    }
    const newCustomers = [...firsts.values()].filter((t) => t >= rr.from && t <= rr.to).length;
    return { revenue, orders: list.length, newCustomers, aov: list.length ? revenue / list.length : 0 };
  };
  return { now: calc(r), prev: calc(prev) };
}

export const change = (now: number, prev: number) => (prev === 0 ? (now === 0 ? 0 : null) : (now - prev) / prev);

export function daily(db: DB, r: Range) {
  const days = Math.max(1, Math.round((r.to - r.from + 1) / DAY));
  const buckets = Array.from({ length: days }, (_, i) => ({ t: r.from + i * DAY, value: 0 }));
  for (const o of ordersIn(db, r).filter(counts)) {
    const i = Math.floor((new Date(o.createdAt).getTime() - r.from) / DAY);
    if (buckets[i]) buckets[i].value += o.total;
  }
  return buckets.map((b) => ({ day: new Date(b.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), value: Math.round(b.value * 100) / 100 }));
}

export function byProduct(db: DB, r: Range) {
  const m = new Map<string, { name: string; units: number; revenue: number }>();
  for (const o of ordersIn(db, r).filter(counts))
    for (const it of o.items) {
      const p = db.products.find((x) => x.id === it.productId);
      const cur = m.get(it.productId) ?? { name: p?.name ?? it.name, units: 0, revenue: 0 };
      cur.units += it.qty;
      cur.revenue += it.qty * it.unitPrice;
      m.set(it.productId, cur);
    }
  return [...m.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.units - a.units);
}

export function byCategory(db: DB, r: Range) {
  const m = new Map<string, number>();
  for (const row of byProduct(db, r)) {
    const cat = db.products.find((p) => p.id === row.id)?.categoryId ?? 'other';
    m.set(cat, (m.get(cat) ?? 0) + row.revenue);
  }
  return db.categories
    .map((c) => ({ name: c.name, value: Math.round((m.get(c.id) ?? 0) * 100) / 100 }))
    .sort((a, b) => b.value - a.value);
}

export function voucherUse(db: DB, r: Range) {
  return db.vouchers.map((v) => {
    const list = ordersIn(db, r).filter((o) => counts(o) && o.voucherCode === v.code);
    return { code: v.code, orders: list.length, discount: list.reduce((n, o) => n + o.discount, 0), revenue: list.reduce((n, o) => n + o.total, 0) };
  });
}

export type VoucherState = 'Scheduled' | 'Active' | 'Expired' | 'Deactivated' | 'Used up';
export function voucherState(v: DB['vouchers'][number], now = Date.now()): VoucherState {
  if (!v.active) return 'Deactivated';
  if (new Date(v.startsAt).getTime() > now) return 'Scheduled';
  if (new Date(v.endsAt).getTime() < now) return 'Expired';
  if (v.used >= v.usageLimit) return 'Used up';
  return 'Active';
}
