import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { PRODUCTS, formatRM, priceFor, productBySlug, type Product } from '../data/products';
import { isListed, refreshCatalogue, shippingRates, stockLeft, useCatalogue } from '../data/catalogue';
import { cartTotals, type Delivery, type ShopVoucher } from '../data/pricing';
import { api } from '../lib/api';
import { prefersReducedMotion, store } from '../lib/env';

// ─────────────────────────────── Cart ───────────────────────────────
export interface CartLine { key: string; slug: string; pack?: string; qty: number }
interface CartState { lines: CartLine[]; voucher: ShopVoucher | null }
type Action =
  | { type: 'add'; slug: string; pack?: string; qty: number }
  | { type: 'qty'; key: string; qty: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' }
  | { type: 'voucher'; voucher: ShopVoucher | null };

const lineKey = (slug: string, pack?: string) => (pack ? `${slug}:${pack}` : slug);

function cartReducer(s: CartState, a: Action): CartState {
  switch (a.type) {
    case 'add': {
      const key = lineKey(a.slug, a.pack);
      const found = s.lines.find((l) => l.key === key);
      const lines = found
        ? s.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(99, l.qty + a.qty) } : l))
        : [...s.lines, { key, slug: a.slug, pack: a.pack, qty: a.qty }];
      return { ...s, lines };
    }
    case 'qty':
      return { ...s, lines: s.lines.map((l) => (l.key === a.key ? { ...l, qty: Math.max(1, Math.min(99, a.qty)) } : l)) };
    case 'remove':
      return { ...s, lines: s.lines.filter((l) => l.key !== a.key) };
    case 'clear':
      return { lines: [], voucher: null };
    case 'voucher':
      return { ...s, voucher: a.voucher };
  }
}

/** The saved cart (older saves kept the voucher as a bare code; it's dropped and checked again). */
const loadCart = (): CartState => {
  const s = store.get<{ lines?: CartLine[]; voucher?: unknown }>('gg-cart', {});
  const v = s.voucher && typeof s.voucher === 'object' ? (s.voucher as ShopVoucher) : null;
  return { lines: Array.isArray(s.lines) ? s.lines : [], voucher: v };
};

/** An order as the confirmation page shows it (from GET /api/orders/:number). */
export interface Order {
  number: string;
  date: string;
  status: 'paid' | 'pending' | 'failed';
  lines: { slug: string; name: string; qty: number; price: number }[];
  subtotal: number;
  savings: number;
  shipping: number;
  total: number;
  points: number;
  name: string;
  email: string;
  address: string;
  delivery: Delivery;
  payment: string;
  voucher?: string;
  cancelReason: string | null;
}

export type PayMethod = 'card' | 'fpx' | 'grabpay';
export interface CheckoutDetails {
  contact: { name: string; email: string; phone: string };
  address: { line: string; postcode: string; city: string; state: string };
  delivery: Delivery;
  method: PayMethod;
}
/** Where checkout goes next: Stripe's test page, or the built-in test gateway. */
export interface CheckoutStart {
  order: { number: string; token: string };
  next: { kind: 'redirect'; url: string } | { kind: 'sandbox'; total: number; method: PayMethod };
}

/** The last order placed in this browser, so the confirmation page can find it again. */
export const LAST_ORDER_KEY = 'gg-last-order';

interface CartCtx {
  lines: (CartLine & { product: Product; unit: number; packLabel?: string })[];
  count: number;
  subtotal: number;
  savings: number;
  discount: number;
  shipping: number;
  total: number;
  points: number;
  toFreeShipping: number;
  expressFee: number;
  voucher: ShopVoucher | null;
  /** Returns false when the product is out of stock or not on sale (a toast says why). */
  add: (slug: string, opts?: { pack?: string; qty?: number; from?: Element | null; silent?: boolean }) => boolean;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Checks the code with the store; resolves to why it can't be used, or null once applied. */
  applyVoucher: (code: string) => Promise<string | null>;
  removeVoucher: () => void;
  miniOpen: boolean;
  setMiniOpen: (v: boolean) => void;
  lastAdded: string | null;
  /** Saves the order (prices worked out again by the store) and starts the payment. */
  checkout: (d: CheckoutDetails) => Promise<CheckoutStart>;
}

// ─────────────────────────────── UI ───────────────────────────────
export interface ToastAction { label: string; run: () => void }
export interface Toast { id: number; text: string; tone?: 'ok' | 'info'; action?: ToastAction }
export interface Fly { id: number; x: number; y: number }
export interface User { name: string; email: string; points: number; joinedAt: string; address: string | null }
interface UICtx {
  toasts: Toast[];
  toast: (text: string, tone?: Toast['tone'], action?: ToastAction) => void;
  dismiss: (id: number) => void;
  flies: Fly[];
  fly: (from: Element) => void;
  landFly: (id: number) => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
  /** The signed-in shopper (null when signed out). */
  user: User | null;
  /** Logs in a shopper, or a staff member (then `staff` is true and Ruvia Admin should open). */
  signIn: (email: string, password: string) => Promise<{ staff: boolean }>;
  register: (d: { name: string; email: string; password: string; phone?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  /** Reads the account again (points change after an order is paid). */
  refreshUser: () => Promise<void>;
}

const CartContext = createContext<CartCtx | null>(null);
const UIContext = createContext<UICtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  // UI ------------------------------------------------------------
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flies, setFlies] = useState<Fly[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  // The last known account shows straight away; the store confirms it on load.
  const [user, setUserState] = useState<User | null>(() => {
    const u = store.get<User | null>('gg-user', null);
    return u && typeof u.points === 'number' ? u : null;
  });
  const nextId = useRef(1);

  const setUser = useCallback((u: User | null) => {
    setUserState(u);
    store.set('gg-user', u);
  }, []);

  // Toasts hide themselves after 5 s (paused on hover or focus): see Toasts in Overlays.tsx.
  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok', action?: ToastAction) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, text, tone, action }]);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const fly = useCallback((from: Element) => {
    if (prefersReducedMotion()) return; // reduced motion: no fly-to-cart, the mini cart just opens
    const r = from.getBoundingClientRect();
    const id = nextId.current++;
    setFlies((f) => [...f, { id, x: r.left + r.width / 2, y: r.top + r.height / 2 }]);
  }, []);
  const landFly = useCallback((id: number) => setFlies((f) => f.filter((x) => x.id !== id)), []);

  const refreshUser = useCallback(async () => {
    try {
      setUser((await api<{ user: User | null }>('/auth/me')).user);
    } catch {
      /* offline: keep the last known account */
    }
  }, [setUser]);
  useEffect(() => void refreshUser(), [refreshUser]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const r = await api<{ user?: User; staff?: boolean }>('/auth/login', { email, password });
      if (r.user) setUser(r.user);
      return { staff: !!r.staff };
    },
    [setUser],
  );
  const register = useCallback(
    async (d: { name: string; email: string; password: string; phone?: string }) => {
      setUser((await api<{ user: User }>('/auth/register', d)).user);
    },
    [setUser],
  );
  const signOut = useCallback(async () => {
    await api('/auth/logout', {}).catch(() => undefined);
    setUser(null);
  }, [setUser]);

  // Cart ----------------------------------------------------------
  const [state, dispatch] = useReducer(cartReducer, undefined, loadCart);
  const [miniOpen, setMiniOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);

  useEffect(() => store.set('gg-cart', state), [state]);
  // Changes saved in Ruvia Admin (prices, stock, delivery fees) re-render the cart.
  const catalogue = useCatalogue();
  const stateRef = useRef(state);
  stateRef.current = state;

  const lines = useMemo(
    () =>
      state.lines
        .map((l) => {
          const product = productBySlug(l.slug);
          // Archived or out-of-stock products drop out; a line never holds more than is left.
          if (!product || !isListed(l.slug)) return null;
          const left = stockLeft(l.slug);
          if (left === 0) return null;
          const qty = left === null ? l.qty : Math.min(l.qty, left);
          return { ...l, qty, product, unit: priceFor(product, l.pack), packLabel: product.packs?.find((p) => p.id === l.pack)?.label };
        })
        .filter(Boolean) as CartCtx['lines'],
    [state.lines, catalogue], // catalogue: admin changes (prices, stock)
  );

  const t = cartTotals(
    lines.map((l) => ({ unit: l.unit, qty: l.qty, category: l.product.category, compareAt: l.product.compareAt })),
    state.voucher,
    shippingRates(),
  );

  const add: CartCtx['add'] = useCallback(
    (slug, opts = {}) => {
      const p = productBySlug(slug);
      if (!p) return false;
      const qty = opts.qty ?? 1;
      const left = stockLeft(slug);
      if (!isListed(slug) || left === 0) {
        toast(`${p.name} is out of stock`, 'info');
        return false;
      }
      const inCart = stateRef.current.lines.filter((l) => l.slug === slug).reduce((n, l) => n + l.qty, 0);
      if (left !== null && inCart + qty > left) {
        toast(inCart >= left ? `All ${left} left of ${p.name} are in your cart` : `Only ${left - inCart} more of ${p.name} left`, 'info');
        return false;
      }
      const pack = opts.pack ?? p.packs?.[0]?.id;
      dispatch({ type: 'add', slug, pack, qty });
      setLastAdded(lineKey(slug, pack));
      if (opts.from) fly(opts.from);
      // The mini cart opens as the 400 ms fly-to-cart dot lands.
      if (!opts.silent) window.setTimeout(() => setMiniOpen(true), opts.from && !prefersReducedMotion() ? 380 : 0);
      return true;
    },
    [fly, toast],
  );

  const applyVoucher = useCallback(
    async (code: string) => {
      try {
        const { voucher } = await api<{ voucher: ShopVoucher }>('/vouchers/check', { code });
        if (t.subtotal < voucher.minSpend) return `${voucher.code} needs a spend of ${formatRM(voucher.minSpend)} or more.`;
        dispatch({ type: 'voucher', voucher });
        return null;
      } catch (e) {
        return e instanceof Error ? e.message : 'That code isn’t valid.';
      }
    },
    [t.subtotal],
  );

  const checkout = useCallback(
    async (d: CheckoutDetails) => {
      const r = await api<CheckoutStart>('/checkout', {
        ...d,
        lines: lines.map((l) => ({ slug: l.slug, pack: l.pack, qty: l.qty })),
        voucher: state.voucher?.code,
      });
      store.set(LAST_ORDER_KEY, r.order);
      return r;
    },
    [lines, state.voucher],
  );

  const cart: CartCtx = {
    lines,
    count: t.count,
    subtotal: t.subtotal,
    savings: t.savings,
    discount: t.discount,
    shipping: t.shipping,
    total: Math.max(0, t.after + t.shipping),
    points: t.points,
    toFreeShipping: t.toFreeShipping,
    expressFee: t.expressFee,
    voucher: state.voucher,
    add,
    setQty: (key, qty) => {
      const line = state.lines.find((l) => l.key === key);
      const left = line ? stockLeft(line.slug) : null;
      if (line && left !== null) {
        const others = state.lines.filter((l) => l.slug === line.slug && l.key !== key).reduce((n, l) => n + l.qty, 0);
        if (qty > left - others) {
          toast(`Only ${left} of ${productBySlug(line.slug)?.name ?? 'this'} left`, 'info');
          qty = Math.max(1, left - others);
        }
      }
      dispatch({ type: 'qty', key, qty });
    },
    remove: (key) => dispatch({ type: 'remove', key }),
    clear: () => {
      dispatch({ type: 'clear' });
      void refreshCatalogue(); // stock has moved
    },
    applyVoucher,
    removeVoucher: () => dispatch({ type: 'voucher', voucher: null }),
    miniOpen,
    setMiniOpen,
    lastAdded,
    checkout,
  };

  const ui: UICtx = { toasts, toast, dismiss, flies, fly, landFly, searchOpen, setSearchOpen, user, signIn, register, signOut, refreshUser };

  return (
    <UIContext.Provider value={ui}>
      <CartContext.Provider value={cart}>{children}</CartContext.Provider>
    </UIContext.Provider>
  );
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error('useCart must be used inside AppProvider');
  return c;
}
export function useUI() {
  const c = useContext(UIContext);
  if (!c) throw new Error('useUI must be used inside AppProvider');
  return c;
}

export const searchCatalogue = (q: string) => {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return PRODUCTS.filter((p) => `${p.name} ${p.short} ${p.category} ${p.benefits.join(' ')}`.toLowerCase().includes(t));
};
