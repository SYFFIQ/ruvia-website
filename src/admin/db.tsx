// Ruvia Admin state: the data from the database (loaded once through the API),
// sign-in, the activity log (FR-R4), toasts and theme.
//
// Every change updates the screen straight away, then goes to the API as a batch
// of record writes (in order, one batch at a time). The API checks the role's
// rights and refuses a write if someone else changed that record first; then the
// latest data is loaded again and a toast says what happened.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiFailure, problem } from '../lib/api';
import { store } from '../lib/env';
import type { ActivityEntry, AdminUser, Collection, DB, Settings, Versions } from './types';

const THEME = 'ruvia-admin-theme';

export const ENTITY_LABEL: Record<Collection, string> = {
  products: 'Product',
  categories: 'Category',
  inventory: 'Stock',
  orders: 'Order',
  customers: 'Customer',
  reviews: 'Review',
  vouchers: 'Voucher',
  draws: 'Lucky draw',
  content: 'Content',
  users: 'Admin user',
};
const COLLECTIONS = Object.keys(ENTITY_LABEL) as Collection[];

type Rec<K extends Collection> = DB[K][number];
export interface ToastAction { label: string; run: () => void }
export interface AdminToast { id: number; text: string; tone: 'ok' | 'error' | 'info'; action?: ToastAction }
export type Theme = 'light' | 'dark';
/** loading: first check; signed-out: show the sign-in page; ready: data loaded; offline: the API can't be reached. */
export type Phase = 'loading' | 'signed-out' | 'ready' | 'offline';

interface LogInput { action: ActivityEntry['action']; entity: string; entityId: string; summary: string }

interface AdminCtx {
  phase: Phase;
  db: DB;
  me: AdminUser | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  /** Create or update one record (matched by id) and log it. */
  save: <K extends Collection>(col: K, rec: Rec<K>, summary?: string) => void;
  /** Delete one record and log it; the toast offers Undo for 5 s. */
  remove: <K extends Collection>(col: K, id: string, label: string) => void;
  /** Any other change, with an optional log line. */
  change: (fn: (db: DB) => DB, log?: LogInput) => void;
  saveSettings: (s: Settings) => void;
  /** Loads the latest data from the database. */
  reload: () => Promise<void>;
  /** Sample records in the database (orders, customers, reviews, draws). */
  samples: number;
  sampleData: (action: 'remove' | 'add') => Promise<void>;
  /** Sets a staff member's password (your own needs your current one). */
  setPassword: (userId: string, password: string, current?: string) => Promise<void>;
  toasts: AdminToast[];
  toast: (text: string, tone?: AdminToast['tone'], action?: ToastAction) => void;
  dismiss: (id: number) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
}

const Ctx = createContext<AdminCtx | null>(null);

const EMPTY: DB = {
  version: 0,
  seededAt: '',
  products: [], categories: [], inventory: [], orders: [], customers: [], reviews: [], vouchers: [], draws: [], content: [], users: [], activity: [],
  settings: { storeName: 'Ruvia', email: '', phone: '', address: '', shippingStandard: 8, shippingExpress: 15, freeShippingThreshold: 80, sstRate: 0, demoSlow: false, demoError: false },
};

interface Snapshot { db: Omit<DB, 'version' | 'seededAt'>; versions: Versions; settingsVersion: number; me: AdminUser; samples: number }

let nextId = 1;
const uid = (p: string) => `${p}-${Date.now().toString(36)}${(nextId++).toString(36)}`;
export { uid };

/** What changed between two copies of the data: records to write and ids to delete. */
function diff(prev: DB, next: DB) {
  const puts: { col: Collection; rec: { id: string } }[] = [];
  const deletes: { col: Collection; id: string }[] = [];
  for (const col of COLLECTIONS) {
    const a = prev[col] as { id: string }[];
    const b = next[col] as { id: string }[];
    if (a === b) continue;
    const before = new Map(a.map((r) => [r.id, r]));
    for (const r of b) if (before.get(r.id) !== r) puts.push({ col, rec: r });
    const after = new Set(b.map((r) => r.id));
    for (const r of a) if (!after.has(r.id)) deletes.push({ col, id: r.id });
  }
  return { puts, deletes, settings: prev.settings !== next.settings ? next.settings : null };
}

export function AdminProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [db, setDbState] = useState<DB>(EMPTY);
  const [me, setMe] = useState<AdminUser | null>(null);
  const [samples, setSamples] = useState(0);
  const [toasts, setToasts] = useState<AdminToast[]>([]);
  const [theme, setThemeState] = useState<Theme>(() =>
    store.get<Theme | null>(THEME, null) ?? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
  const toastId = useRef(1);
  const dbRef = useRef(db);
  const versions = useRef<Versions>({});
  const settingsVersion = useRef(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const meRef = useRef(me);
  meRef.current = me;

  const setDb = (next: DB) => {
    dbRef.current = next;
    setDbState(next);
  };

  const toast = useCallback((text: string, tone: AdminToast['tone'] = 'ok', action?: ToastAction) => {
    const id = toastId.current++;
    setToasts((t) => [...t.slice(-2), { id, text, tone, action }]);
  }, []);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  // Theme on <html>, so Bootstrap and the role variables follow it.
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#2B0A0F' : '#FBF4EC');
  }, [theme]);
  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    store.set(THEME, t);
  }, []);

  // ── Loading ────────────────────────────────────────────────────────────
  const applySnapshot = useCallback((s: Snapshot) => {
    versions.current = s.versions;
    settingsVersion.current = s.settingsVersion;
    setDb({ ...EMPTY, ...s.db, version: 1, seededAt: '' });
    setMe(s.me);
    setSamples(s.samples);
    setPhase('ready');
  }, []);

  const reload = useCallback(async () => {
    try {
      applySnapshot(await api<Snapshot>('/admin/db'));
    } catch (e) {
      if (e instanceof ApiFailure && e.status === 401) {
        setMe(null);
        setPhase('signed-out');
      } else {
        setPhase((p) => (p === 'ready' ? p : 'offline'));
        toast(problem(e), 'error');
      }
    }
  }, [applySnapshot, toast]);

  useEffect(() => void reload(), [reload]);

  // New shop orders: check again when the tab comes back, and every 2 minutes while it's open.
  useEffect(() => {
    if (phase !== 'ready') return;
    const quiet = async () => {
      if (pending.current || document.visibilityState !== 'visible') return;
      const known = new Set(dbRef.current.orders.map((o) => o.id));
      try {
        const s = await api<Snapshot>('/admin/db');
        if (pending.current) return; // a change started meanwhile: keep it on screen
        applySnapshot(s);
        const fresh = s.db.orders.filter((o) => !known.has(o.id)).length;
        if (fresh) toast(fresh === 1 ? '1 new order' : `${fresh} new orders`, 'info');
      } catch {
        /* try again next time */
      }
    };
    const timer = window.setInterval(quiet, 120_000);
    window.addEventListener('focus', quiet);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', quiet);
    };
  }, [phase, applySnapshot, toast]);

  // ── Saving ─────────────────────────────────────────────────────────────
  const logEntry = (log: LogInput, userId = meRef.current?.id ?? 'system'): ActivityEntry => ({ id: uid('log'), userId, at: new Date().toISOString(), ...log });

  /** Shows the change now, then sends it (after any change still on its way). */
  const commit = useCallback(
    (fn: (d: DB) => DB, logs: LogInput[] = []) => {
      const prev = dbRef.current;
      let next = fn(prev);
      if (logs.length) next = { ...next, activity: [...logs.map((l) => logEntry(l)).reverse(), ...next.activity].slice(0, 500) };
      setDb(next);
      const change = diff(prev, next);
      if (!change.puts.length && !change.deletes.length && !change.settings && !logs.length) return;
      pending.current++;
      queue.current = queue.current.then(async () => {
        try {
          const r = await api<{ versions: Versions; settingsVersion?: number }>('/admin/batch', {
            puts: change.puts.map((p) => ({ ...p, v: versions.current[p.col]?.[p.rec.id] ?? null })),
            deletes: change.deletes,
            settings: change.settings ? { doc: change.settings, v: settingsVersion.current } : undefined,
            logs,
          });
          for (const [col, ids] of Object.entries(r.versions) as [Collection, Record<string, number>][]) Object.assign((versions.current[col] ??= {}), ids);
          for (const d of change.deletes) delete versions.current[d.col]?.[d.id];
          if (r.settingsVersion) settingsVersion.current = r.settingsVersion;
        } catch (e) {
          // Not saved: say why and show what the database really holds.
          toast(`Not saved. ${problem(e)}`, 'error');
          if (e instanceof ApiFailure && e.status === 401) {
            setMe(null);
            setPhase('signed-out');
          } else await reload();
        } finally {
          pending.current--;
        }
      });
    },
    [reload, toast], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const change = useCallback((fn: (db: DB) => DB, log?: LogInput) => commit(fn, log ? [log] : []), [commit]);

  const save = useCallback(
    <K extends Collection>(col: K, rec: Rec<K>, summary?: string) => {
      const exists = (dbRef.current[col] as Rec<K>[]).some((x) => x.id === rec.id);
      const name = 'name' in rec ? String(rec.name) : 'title' in rec ? String(rec.title) : 'code' in rec ? String(rec.code) : rec.id;
      commit(
        (d) => {
          const list = d[col] as Rec<K>[];
          return { ...d, [col]: exists ? list.map((x) => (x.id === rec.id ? rec : x)) : [rec, ...list] };
        },
        [{ action: exists ? 'Updated' : 'Created', entity: ENTITY_LABEL[col], entityId: rec.id, summary: summary ?? name }],
      );
    },
    [commit],
  );

  const remove = useCallback(
    <K extends Collection>(col: K, id: string, label: string) => {
      const list = dbRef.current[col] as Rec<K>[];
      const index = list.findIndex((x) => x.id === id);
      if (index < 0) return;
      const rec = list[index];
      commit((d) => ({ ...d, [col]: (d[col] as Rec<K>[]).filter((x) => x.id !== id) }), [{ action: 'Deleted', entity: ENTITY_LABEL[col], entityId: id, summary: label }]);
      toast(`${ENTITY_LABEL[col]} deleted: ${label}`, 'ok', {
        label: 'Undo',
        run: () =>
          commit(
            (d) => {
              const now = [...(d[col] as Rec<K>[])];
              now.splice(Math.min(index, now.length), 0, rec);
              return { ...d, [col]: now };
            },
            [{ action: 'Created', entity: ENTITY_LABEL[col], entityId: id, summary: `${label} (undo delete)` }],
          ),
      });
    },
    [commit, toast],
  );

  const saveSettings = useCallback((s: Settings) => change((d) => ({ ...d, settings: s }), { action: 'Updated', entity: 'Settings', entityId: 'settings', summary: 'Store settings' }), [change]);

  // ── Sign-in, passwords, sample data ────────────────────────────────────
  const signIn = useCallback(
    async (email: string, password: string) => {
      try {
        await api('/admin/login', { email, password });
        await reload();
        return null;
      } catch (e) {
        return problem(e);
      }
    },
    [reload],
  );

  const signOut = useCallback(async () => {
    await queue.current; // finish saving first
    await api('/admin/logout', {}).catch(() => undefined);
    setMe(null);
    setDb(EMPTY);
    setPhase('signed-out');
  }, []);

  const setPassword = useCallback(
    async (userId: string, password: string, current?: string) => {
      await api(`/admin/users/${encodeURIComponent(userId)}/password`, { password, current });
      await reload();
    },
    [reload],
  );

  const sampleData = useCallback(
    async (action: 'remove' | 'add') => {
      await queue.current;
      await api('/admin/sample', { action });
      await reload();
    },
    [reload],
  );

  const value: AdminCtx = { phase, db, me, signIn, signOut, save, remove, change, saveSettings, reload, samples, sampleData, setPassword, toasts, toast, dismiss, theme, setTheme };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdmin() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAdmin must be used inside AdminProvider');
  return c;
}

/** Counts that need action, for sidebar badges, the bell and the dashboard. */
export function useAttention() {
  const { db } = useAdmin();
  return useMemo(() => {
    const orders = db.orders.filter((o) => o.fulfilmentStatus === 'Pending' || o.fulfilmentStatus === 'Paid' || o.fulfilmentStatus === 'Return requested').length;
    const reviews = db.reviews.filter((r) => r.status === 'Pending').length;
    const stock = db.inventory.filter((i) => {
      const p = db.products.find((x) => x.id === i.productId);
      return p && p.status === 'Active' && i.onHand < i.reorderLevel;
    }).length;
    return { orders, reviews, stock };
  }, [db.orders, db.reviews, db.inventory, db.products]);
}
