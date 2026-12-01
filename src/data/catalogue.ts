// The live catalogue: products, stock and delivery fees from the database
// (GET /api/catalogue), as edited in Ruvia Admin.
//   - products: name, price, sale price (pack prices keep their ratio), category,
//     size, description, ingredients; only Active products are listed, archived
//     ones stay findable by slug, and products created in the admin appear;
//   - stock: units on hand;
//   - delivery: standard and express fees and the free-delivery threshold.
// Until the first answer arrives (or if the API can't be reached) the shop shows
// the catalogue as written in products.ts. Vouchers are checked by the API, never
// listed here, so codes stay private.
import { useSyncExternalStore } from 'react';
import { api } from '../lib/api';
import { CATEGORIES, FREE_SHIPPING, PRODUCTS, registerProduct, type CategoryId, type Product, type VisualKind } from './products';
import { livePrices, type Rates } from './pricing';

/** A product as the API sends it (the admin's record, without images and internal fields). */
interface LiveProduct {
  id: string;
  slug: string;
  name: string;
  categoryId: string;
  price: number;
  salePrice?: number;
  size: string;
  description: string;
  ingredients: string;
  nutrients: string;
  visual: VisualKind;
  status: 'Active' | 'Archived';
}
interface Catalogue { products: LiveProduct[]; stock: Record<string, number>; rates: Rates; payments: 'stripe' | 'sandbox' }

// ── Products ──────────────────────────────────────────────────────────────
type Editable = Pick<Product, 'name' | 'category' | 'price' | 'compareAt' | 'packs' | 'size' | 'description' | 'ingredients'>;
const pick = (p: Product): Editable => ({
  name: p.name,
  category: p.category,
  price: p.price,
  compareAt: p.compareAt,
  packs: p.packs?.map((k) => ({ ...k })),
  size: p.size,
  description: [...p.description],
  ingredients: p.ingredients,
});

/** The catalogue as written in products.ts, in its order, so edits can be undone. */
const SEEDED = [...PRODUCTS];
const ORIGINAL = new Map(SEEDED.map((p) => [p.slug, pick(p)]));
SEEDED.forEach(registerProduct); // hidden products stay findable (carts, bundles, recipes, old links)
const ADDED = new Map<string, Product>(); // products created in the admin, reused so their identity is stable

const isCategory = (id: string): id is CategoryId => CATEGORIES.some((c) => c.id === id);
const paragraphs = (s: string | undefined) => (s ?? '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);

function edited(base: Editable, a: LiveProduct): Editable {
  const live = livePrices(base, a);
  if (!live) return base;
  const description = paragraphs(a.description);
  return {
    name: a.name?.trim() || base.name,
    category: isCategory(a.categoryId) ? a.categoryId : base.category,
    ...live,
    size: a.size?.trim() || base.size,
    description: description.length ? description : base.description,
    ingredients: a.ingredients?.trim() || base.ingredients,
  };
}

/** A product created in the admin: it has no rating, goals or pairing yet. */
function created(a: LiveProduct): Product {
  const description = paragraphs(a.description);
  const live = livePrices(undefined, a);
  return {
    slug: a.slug || a.id,
    name: a.name,
    category: isCategory(a.categoryId) ? a.categoryId : 'food-beverage',
    short: description[0]?.split(/(?<=\.)\s/)[0] ?? '',
    description: description.length ? description : [''],
    price: live?.price ?? 0,
    compareAt: live?.compareAt,
    goals: [],
    rating: 0,
    reviews: 0,
    visual: a.visual ?? 'juice',
    benefits: (a.nutrients ?? '').split(/;|\n/).map((x) => x.trim()).filter(Boolean),
    howToUse: '',
    ingredients: a.ingredients ?? '',
    size: a.size ?? '',
    pairsWith: [],
  };
}

let data: Catalogue | null = null;

function applyProducts() {
  const visible: Product[] = [];
  for (const p of SEEDED) {
    const base = ORIGINAL.get(p.slug)!;
    const a = data?.products.find((x) => x.id === p.slug || x.slug === p.slug);
    Object.assign(p, a ? edited(base, a) : pick({ ...p, ...base }));
    // With live data, a product the admin deleted, archived or left as a draft is not listed.
    if (!data || a?.status === 'Active') visible.push(p);
  }
  for (const a of data?.products ?? []) {
    if (a.status !== 'Active' || ORIGINAL.has(a.id) || ORIGINAL.has(a.slug)) continue;
    const slug = a.slug || a.id;
    const p = ADDED.get(slug) ?? ({} as Product);
    Object.assign(p, created(a));
    ADDED.set(slug, p);
    registerProduct(p);
    visible.push(p);
  }
  PRODUCTS.splice(0, PRODUCTS.length, ...visible);
}

/** Is the product on sale in the shop right now (listed, not archived or a draft)? */
export const isListed = (slug: string) => PRODUCTS.some((p) => p.slug === slug);

/** Units left to sell, or null when not known yet (or the product has no stock record). */
export function stockLeft(slug: string): number | null {
  const p = PRODUCTS.find((x) => x.slug === slug);
  const id = data?.products.find((x) => x.slug === slug || x.id === slug)?.id ?? p?.slug ?? slug;
  const n = data?.stock[id];
  return n === undefined ? null : Math.max(0, Math.floor(n));
}

/** Delivery fees and the free-delivery threshold (RM). */
export const shippingRates = (): Rates => data?.rates ?? { standard: 8, express: 15, freeOver: FREE_SHIPPING };

/** Which payment step checkout uses: Stripe's test page, or the built-in test gateway. */
export const paymentProvider = () => data?.payments ?? 'sandbox';

// ── Loading and updates ───────────────────────────────────────────────────────
let version = 0;
let signature = '';
const listeners = new Set<() => void>();
const notify = () => {
  version++;
  listeners.forEach((fn) => fn());
};

let loading: Promise<void> | null = null;
let loadedAt = 0;

/** Fetches the catalogue again (stock and prices may have changed). */
export function refreshCatalogue(): Promise<void> {
  loading ??= api<Catalogue>('/catalogue')
    .then((next) => {
      loadedAt = Date.now();
      const sig = JSON.stringify(next);
      if (sig === signature) return;
      signature = sig;
      data = next;
      applyProducts();
      notify();
    })
    .catch(() => undefined) // offline or the API is down: keep showing what we have
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Load at start-up, then again when the tab comes back after a while. */
export function startCatalogue() {
  void refreshCatalogue();
  const again = () => document.visibilityState === 'visible' && Date.now() - loadedAt > 30_000 && void refreshCatalogue();
  document.addEventListener('visibilitychange', again);
  window.addEventListener('focus', again);
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** Re-renders the caller when the catalogue changes; returns a number that changes with it. */
export const useCatalogue = () => useSyncExternalStore(subscribe, () => version);
