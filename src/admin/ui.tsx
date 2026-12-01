// Shared building blocks for every admin module ("Shared CRUD UI patterns").
// A staff member who learns Products already knows Vouchers.
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ButtonHTMLAttributes, type FormEvent, type ReactNode,
} from 'react';
import { Dropdown, Form, Modal, Pagination, Spinner, Toast, ToastContainer } from 'react-bootstrap';
import { Link, useBlocker, useSearchParams } from 'react-router-dom';
import { useMedia } from '../lib/env';
import { useAdmin } from './db';
import { Icon, type AdminIcon } from './icons';

// ───────────────────────────── Formatters ─────────────────────────────
export const rm = (n: number) => `RM ${n.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (s?: string) =>
  s ? `${fmtDate(s)}, ${new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : '—';
/** yyyy-mm-dd in local time (toISOString would shift Malaysian dates back a day). */
export const toInputDate = (s?: string | number | Date) => {
  if (s === undefined || s === '') return '';
  const d = new Date(s);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const todayInput = () => toInputDate(Date.now());
export const fromInputDate = (s: string, endOfDay = false) => new Date(`${s}T${endOfDay ? '23:59:59' : '00:00:00'}`).toISOString();
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-MY')} ${n === 1 ? one : many}`;

export const useDesktop = () => useMedia('(min-width: 768px)');

/** Bootstrap button as a plain <button>. (react-bootstrap's Button types are too heavy for tsc with React 19.) */
export function Button({ variant = 'primary', size, className = '', type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string; size?: 'sm' | 'lg' }) {
  return <button type={type} className={`btn btn-${variant}${size ? ` btn-${size}` : ''} ${className}`} {...p} />;
}

// ───────────────────────────── Status chips (FR-U7) ─────────────────────────────
const TONE: Record<string, 'success' | 'muted' | 'action' | 'neutral'> = {
  Active: 'success', Delivered: 'success', Approved: 'success', Published: 'success', Running: 'success', 'In stock': 'success', Paid: 'neutral',
  Draft: 'muted', Archived: 'muted', Hidden: 'muted', Expired: 'muted', Ended: 'muted', Unpublished: 'muted', Deactivated: 'muted', Anonymised: 'muted', Returned: 'muted', Refunded: 'muted',
  Cancelled: 'action', 'Out of stock': 'action', Blocked: 'action', 'Return requested': 'action', 'Low stock': 'action', Unpaid: 'action',
};
export function Chip({ children, tone }: { children: string; tone?: 'success' | 'muted' | 'action' | 'neutral' }) {
  return <span className={`adm-chip is-${tone ?? TONE[children] ?? 'neutral'}`}>{children}</span>;
}

// ───────────────────────────── Page header ─────────────────────────────
export function PageHeader({ title, count, sub, actions, back }: { title: string; count?: number; sub?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <header className="adm-page-head">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="adm-back small">
            <Icon name="chevronLeft" size={16} /> {back.label}
          </Link>
        )}
        <h1>
          {title} {count !== undefined && <span className="adm-count">{count.toLocaleString('en-MY')}</span>}
        </h1>
        {sub && <p className="text-muted-2 mb-0">{sub}</p>}
      </div>
      {actions && <div className="adm-page-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, action, children, className = '', bodyClass = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={`adm-card ${className}`}>
      {(title || action) && (
        <div className="adm-card-head">
          {title && <h2 className="h6 mb-0">{title}</h2>}
          {action}
        </div>
      )}
      <div className={`adm-card-body ${bodyClass}`}>{children}</div>
    </section>
  );
}

// ───────────────────────────── States (FR-U6, FR-D3) ─────────────────────────────
export function EmptyState({ icon = 'box', title, text, action }: { icon?: AdminIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="adm-empty">
      <span className="adm-empty-icon"><Icon name={icon} size={24} /></span>
      <p className="fw-semibold mb-1">{title}</p>
      {text && <p className="text-muted-2 small mb-3">{text}</p>}
      {action}
    </div>
  );
}
export function ErrorState({ onRetry, what = 'this list' }: { onRetry: () => void; what?: string }) {
  return (
    <div className="adm-empty" role="alert">
      <span className="adm-empty-icon is-error"><Icon name="alert" size={24} /></span>
      <p className="fw-semibold mb-1">Couldn’t load {what}</p>
      <p className="text-muted-2 small mb-3">This is the demo error state (Settings → Demo states).</p>
      <button type="button" className="btn btn-outline-dark btn-sm" onClick={onRetry}>
        <Icon name="refresh" size={16} /> Retry
      </button>
    </div>
  );
}
export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="adm-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <span key={i} />)}
    </div>
  );
}

/** Loading and error states for the demo: lists are local, so these are simulated from Settings. */
export function useDemoLoad() {
  const { db } = useAdmin();
  const { demoSlow, demoError } = db.settings;
  const [loading, setLoading] = useState(true);
  const [retried, setRetried] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), demoSlow ? 900 : 120);
    return () => window.clearTimeout(t);
  }, [demoSlow]);
  return { loading, error: demoError && !retried, retry: () => setRetried(true) };
}

// ───────────────────────────── Toasts (FR-U5) ─────────────────────────────
export function Toasts() {
  const { toasts, dismiss } = useAdmin();
  return (
    <ToastContainer position="bottom-end" className="p-3 position-fixed adm-toasts" aria-live="polite">
      {toasts.map((t) => (
        <Toast key={t.id} onClose={() => dismiss(t.id)} autohide delay={5000} className={`adm-toast is-${t.tone}`}>
          <Toast.Body className="d-flex align-items-center gap-2">
            <Icon name={t.tone === 'error' ? 'alert' : 'check'} size={18} className="flex-shrink-0" />
            <span className="me-auto">{t.text}</span>
            {t.action && (
              <button type="button" className="btn btn-link btn-sm p-0 fw-semibold" onClick={() => { t.action!.run(); dismiss(t.id); }}>
                {t.action.label}
              </button>
            )}
            <button type="button" className="btn-close btn-close-sm" aria-label="Close" onClick={() => dismiss(t.id)} />
          </Toast.Body>
        </Toast>
      ))}
    </ToastContainer>
  );
}

// ───────────────────────────── Confirm dialog ─────────────────────────────
interface ConfirmOpts { title: string; body: ReactNode; confirm: string; danger?: boolean; cancel?: string }
const ConfirmCtx = createContext<(o: ConfirmOpts) => Promise<boolean>>(async () => false);
export const useConfirm = () => useContext(ConfirmCtx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});
  const ask = useCallback((o: ConfirmOpts) => {
    setOpts(o);
    return new Promise<boolean>((res) => (resolver.current = res));
  }, []);
  const close = (v: boolean) => {
    resolver.current(v);
    setOpts(null);
  };
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <Modal show={!!opts} onHide={() => close(false)} centered fullscreen="sm-down" aria-labelledby="confirm-title">
        {opts && (
          <>
            <Modal.Header closeButton>
              <Modal.Title id="confirm-title" className="h5">{opts.title}</Modal.Title>
            </Modal.Header>
            <Modal.Body>{opts.body}</Modal.Body>
            <Modal.Footer>
              <button type="button" className="btn btn-outline-dark" onClick={() => close(false)}>{opts.cancel ?? 'Cancel'}</button>
              <button type="button" className={`btn ${opts.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)} autoFocus>{opts.confirm}</button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </ConfirmCtx.Provider>
  );
}

// ───────────────────────────── Forms (FR-U3, FR-U4) ─────────────────────────────
type Rules<T> = Partial<{ [K in keyof T]: (v: T[K], all: T) => string | null }>;

export function useForm<T extends Record<string, unknown>>(initial: T, rules: Rules<T> = {}) {
  const [values, setValues] = useState<T>(initial);
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({});
  const [start, setStart] = useState(() => JSON.stringify(initial));
  const errorOf = (k: keyof T, v = values) => rules[k]?.(v[k], v) ?? null;
  const errors = Object.fromEntries(Object.keys(values).map((k) => [k, touched[k as keyof T] ? errorOf(k as keyof T) : null])) as Record<keyof T, string | null>;
  const set = <K extends keyof T>(k: K, v: T[K]) => setValues((s) => ({ ...s, [k]: v }));
  const blur = (k: keyof T) => setTouched((t) => ({ ...t, [k]: true }));
  const validateAll = () => {
    setTouched(Object.fromEntries(Object.keys(values).map((k) => [k, true])) as Record<keyof T, boolean>);
    const first = (Object.keys(values) as (keyof T)[]).find((k) => errorOf(k));
    if (first) document.getElementById(`f-${String(first)}`)?.focus();
    return !first;
  };
  const reset = (v: T) => {
    setValues(v);
    setTouched({});
    setStart(JSON.stringify(v));
  };
  const dirty = JSON.stringify(values) !== start;
  return { values, set, errors, blur, validateAll, reset, dirty, setValues };
}
export type FormApi<T extends Record<string, unknown>> = ReturnType<typeof useForm<T>>;

/** A labelled field with the error under it. `as` picks input, textarea or select. */
export function Field<T extends Record<string, unknown>>({
  f, name, label, type = 'text', as, options, required, help, min, step, placeholder, rows, className = '', prefix,
}: {
  f: FormApi<T>; name: keyof T & string; label: string; type?: string; as?: 'textarea' | 'select';
  options?: { value: string; label: string }[]; required?: boolean; help?: string; min?: number; step?: number | string;
  placeholder?: string; rows?: number; className?: string; prefix?: string;
}) {
  const id = `f-${name}`;
  const v = f.values[name];
  const err = f.errors[name];
  const onChange = (e: { target: { value: string } }) => f.set(name, (type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value) as T[typeof name]);
  const common = {
    id,
    value: v === undefined || v === null ? '' : String(v),
    onChange,
    onBlur: () => f.blur(name),
    isInvalid: !!err,
    'aria-describedby': [err ? `${id}-err` : '', help ? `${id}-help` : ''].filter(Boolean).join(' ') || undefined,
    required,
  };
  const control =
    as === 'select' ? (
      <Form.Select {...common}>
        {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Form.Select>
    ) : as === 'textarea' ? (
      <Form.Control as="textarea" rows={rows ?? 4} placeholder={placeholder} {...common} />
    ) : (
      <Form.Control type={type} min={min} step={step} placeholder={placeholder} inputMode={type === 'number' ? 'decimal' : undefined} {...common} />
    );
  return (
    <Form.Group className={`mb-3 ${className}`} controlId={id}>
      <Form.Label>
        {label}
        {required && <span className="text-action" aria-hidden> *</span>}
        {required && <span className="visually-hidden"> (required)</span>}
      </Form.Label>
      {prefix ? (
        <div className="input-group has-validation">
          <span className="input-group-text">{prefix}</span>
          {control}
          {err && <Form.Control.Feedback type="invalid" id={`${id}-err`}>{err}</Form.Control.Feedback>}
        </div>
      ) : (
        <>
          {control}
          {err && <Form.Control.Feedback type="invalid" id={`${id}-err`}>{err}</Form.Control.Feedback>}
        </>
      )}
      {help && <Form.Text id={`${id}-help`} className="text-muted-2">{help}</Form.Text>}
    </Form.Group>
  );
}

export const req = (label: string) => (v: unknown) => (v === '' || v === undefined || v === null || (Array.isArray(v) && !v.length) ? `Enter ${label}.` : null);
export const money = (label: string) => (v: unknown) => (v === '' || v === undefined ? `Enter ${label}.` : Number(v) < 0 ? `${label[0].toUpperCase()}${label.slice(1)} can’t be below 0.` : null);
export const email = (v: unknown) => (!v ? 'Enter an email address.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v)) ? null : 'Enter an email like name@example.com.');

/** Warns before leaving a form with unsaved changes (sidebar links, Back and closing the tab). */
export function useUnsavedGuard(dirty: boolean) {
  const confirm = useConfirm();
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    confirm({ title: 'Leave without saving?', body: 'You have unsaved changes on this form. They’ll be lost if you leave.', confirm: 'Leave', cancel: 'Stay', danger: true }).then((ok) =>
      ok ? blocker.proceed() : blocker.reset(),
    );
  }, [blocker, confirm]);
  useEffect(() => {
    if (!dirty) return;
    const on = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', on);
    return () => window.removeEventListener('beforeunload', on);
  }, [dirty]);
}

/** Save, Save and add another, Cancel. Sticks to the bottom on phones (FR-RS3). */
export function SaveBar({ saving, onCancel, addAnother, label = 'Save', dirty }: { saving: boolean; onCancel: () => void; addAnother?: () => void; label?: string; dirty?: boolean }) {
  return (
    <div className="adm-savebar">
      {dirty && <span className="small text-muted-2 me-auto d-none d-sm-inline">Unsaved changes</span>}
      <button type="button" className="btn btn-outline-dark" onClick={onCancel} disabled={saving}>Cancel</button>
      {addAnother && (
        <button type="button" className="btn btn-outline-dark d-none d-sm-inline-flex" onClick={addAnother} disabled={saving}>Save and add another</button>
      )}
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? <><Spinner size="sm" className="me-2" aria-hidden /> Saving…</> : label}
      </button>
    </div>
  );
}

/** Pretend round trip so the spinner on Save is visible (FR-U4). */
export function useSaving() {
  const [saving, setSaving] = useState(false);
  const run = (fn: () => void) => {
    setSaving(true);
    window.setTimeout(() => {
      fn();
      setSaving(false);
    }, 350);
  };
  return { saving, run };
}

export function FormModal({ show, title, onHide, onSubmit, children, saving, submitLabel = 'Save', addAnother, size }: {
  show: boolean; title: string; onHide: () => void; onSubmit: () => void; children: ReactNode; saving: boolean; submitLabel?: string; addAnother?: () => void; size?: 'lg';
}) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <Modal show={show} onHide={onHide} centered fullscreen="sm-down" size={size} aria-labelledby="form-modal-title" backdrop="static">
      <Form noValidate onSubmit={submit}>
        <Modal.Header closeButton>
          <Modal.Title id="form-modal-title" className="h5">{title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{children}</Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline-dark" onClick={onHide} disabled={saving}>Cancel</button>
          {addAnother && <button type="button" className="btn btn-outline-dark" onClick={addAnother} disabled={saving}>Save and add another</button>}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? <><Spinner size="sm" className="me-2" aria-hidden /> Saving…</> : submitLabel}
          </button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

// ───────────────────────────── CSV export ─────────────────────────────
export function downloadCsv(name: string, rows: Record<string, string | number | undefined>[]) {
  if (!rows.length) return;
  const head = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [head.join(','), ...rows.map((r) => head.map((h) => esc(r[h])).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${todayInput()}.csv`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ───────────────────────────── List state in the URL (FR-U8) ─────────────────────────────
export function useListParams() {
  const [params, setParams] = useSearchParams();
  const get = (k: string, d = '') => params.get(k) ?? d;
  const set = (patch: Record<string, string | number | null>, keepPage = false) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(patch)) (v === null || v === '' ? n.delete(k) : n.set(k, String(v)));
        if (!keepPage && !('page' in patch)) n.delete('page');
        return n;
      },
      { replace: true },
    );
  return { get, set, params };
}

// ───────────────────────────── Data table ─────────────────────────────
export interface Column<T> {
  key: string;
  label: string;
  render: (r: T) => ReactNode;
  sort?: (r: T) => string | number;
  /** Hidden below this breakpoint (less important columns at 820 px). */
  hideBelow?: 'lg' | 'xl';
  align?: 'end';
  /** On phones: the card title, or left out of the card. */
  mobile?: 'title' | 'hide';
}
export interface RowAction<T> {
  label: string;
  icon: AdminIcon;
  to?: (r: T) => string;
  run?: (r: T) => void;
  danger?: boolean;
  /** Shown as an icon button on the row (View, Edit); the rest go in More. */
  inline?: boolean;
  show?: (r: T) => boolean;
}
export interface Filter<T> { key: string; label: string; options: { value: string; label: string }[]; test: (r: T, v: string) => boolean }
export interface BulkAction<T> { label: string; icon: AdminIcon; run: (rows: T[]) => void | Promise<void>; danger?: boolean }

export function DataTable<T>({
  rows, columns, rowId, noun, search, filters = [], actions = [], bulk = [], csv, empty, defaultSort, onRowOpen,
}: {
  rows: T[];
  columns: Column<T>[];
  rowId: (r: T) => string;
  noun: [string, string]; // ['product', 'products']
  search?: { placeholder: string; text: (r: T) => string };
  filters?: Filter<T>[];
  actions?: RowAction<T>[];
  bulk?: BulkAction<T>[];
  csv?: (r: T) => Record<string, string | number | undefined>;
  empty: ReactNode;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  onRowOpen?: (r: T) => string;
}) {
  const desktop = useDesktop();
  const { get, set } = useListParams();
  const { loading, error, retry } = useDemoLoad();
  const [hidden, setHidden] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const q = get('q');
  const sortKey = get('sort', defaultSort?.key ?? '');
  const dir = get('dir', defaultSort?.dir ?? 'asc');
  const size = Number(get('size', '10')) || 10;

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    let out = rows.filter((r) => (!t || !search || search.text(r).toLowerCase().includes(t)) && filters.every((f) => !get(f.key) || f.test(r, get(f.key))));
    const col = columns.find((c) => c.key === sortKey);
    if (col?.sort) {
      const s = col.sort;
      out = [...out].sort((a, b) => {
        const x = s(a), y = s(b);
        const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
        return dir === 'desc' ? -c : c;
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, sortKey, dir, ...filters.map((f) => get(f.key))]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const page = Math.min(pages, Math.max(1, Number(get('page', '1')) || 1));
  const view = filtered.slice((page - 1) * size, page * size);
  const visible = columns.filter((c) => !hidden.includes(c.key));
  const activeFilters = filters.filter((f) => get(f.key)).length + (q ? 1 : 0);
  const selRows = rows.filter((r) => selected.includes(rowId(r)));
  const allOnPage = view.length > 0 && view.every((r) => selected.includes(rowId(r)));

  useEffect(() => setSelected((s) => s.filter((id) => rows.some((r) => rowId(r) === id))), [rows, rowId]);

  const toggleSort = (k: string) => set({ sort: k, dir: sortKey === k && dir === 'asc' ? 'desc' : 'asc' }, true);
  const clearFilters = () => set({ q: null, ...Object.fromEntries(filters.map((f) => [f.key, null])) });

  const rowMenu = (r: T) => {
    const list = actions.filter((a) => !a.show || a.show(r));
    const inline = list.filter((a) => a.inline);
    const more = list.filter((a) => !a.inline);
    return (
      <div className="adm-row-actions">
        {inline.map((a) =>
          a.to ? (
            <Link key={a.label} to={a.to(r)} className="btn btn-icon" aria-label={`${a.label}`} title={a.label}>
              <Icon name={a.icon} size={18} />
            </Link>
          ) : (
            <button key={a.label} type="button" className="btn btn-icon" aria-label={a.label} title={a.label} onClick={() => a.run?.(r)}>
              <Icon name={a.icon} size={18} />
            </button>
          ),
        )}
        {more.length > 0 && (
          <Dropdown align="end">
            <Dropdown.Toggle as="button" type="button" className="btn btn-icon no-caret" aria-label="More actions">
              <Icon name="more" size={18} strokeWidth={3} />
            </Dropdown.Toggle>
            <Dropdown.Menu popperConfig={{ strategy: 'fixed' }} renderOnMount>
              {more.map((a) =>
                a.to ? (
                  <Dropdown.Item key={a.label} as={Link} to={a.to(r)}>
                    <Icon name={a.icon} size={16} /> {a.label}
                  </Dropdown.Item>
                ) : (
                  <Dropdown.Item key={a.label} as="button" className={a.danger ? 'text-action' : ''} onClick={() => a.run?.(r)}>
                    <Icon name={a.icon} size={16} /> {a.label}
                  </Dropdown.Item>
                ),
              )}
            </Dropdown.Menu>
          </Dropdown>
        )}
      </div>
    );
  };

  const toolbar = (
    <div className="adm-toolbar">
      {search && (
        <div className="adm-search">
          <Icon name="search" size={18} />
          <Form.Control
            type="search"
            placeholder={search.placeholder}
            aria-label={search.placeholder}
            value={q}
            onChange={(e) => set({ q: e.target.value })}
          />
        </div>
      )}
      {filters.map((f) => (
        <Form.Select key={f.key} aria-label={f.label} value={get(f.key)} onChange={(e) => set({ [f.key]: e.target.value })} className="adm-filter">
          <option value="">{f.label}: all</option>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Form.Select>
      ))}
      <div className="adm-toolbar-end">
        {desktop && (
          <Dropdown align="end" autoClose="outside">
            <Dropdown.Toggle variant="outline-dark" size="sm" className="no-caret" aria-label="Show or hide columns">
              <Icon name="columns" size={16} /> <span className="d-none d-xl-inline">Columns</span>
            </Dropdown.Toggle>
            <Dropdown.Menu className="p-2">
              {columns.filter((c) => c.mobile !== 'title').map((c) => (
                <Form.Check
                  key={c.key}
                  id={`col-${c.key}`}
                  className="px-4 py-1"
                  label={c.label}
                  checked={!hidden.includes(c.key)}
                  onChange={(e) => setHidden((h) => (e.target.checked ? h.filter((k) => k !== c.key) : [...h, c.key]))}
                />
              ))}
            </Dropdown.Menu>
          </Dropdown>
        )}
        {csv && (
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => downloadCsv(noun[1], filtered.map(csv))} disabled={!filtered.length}>
            <Icon name="download" size={16} /> <span className="d-none d-sm-inline">Export</span>
          </button>
        )}
      </div>
    </div>
  );

  let body: ReactNode;
  if (loading) body = <Skeleton rows={6} />;
  else if (error) body = <ErrorState onRetry={retry} what={`the ${noun[1]}`} />;
  else if (!rows.length) body = empty;
  else if (!filtered.length)
    body = (
      <EmptyState
        icon="search"
        title={`No ${noun[1]} match these filters`}
        text="Try a different search word or clear the filters."
        action={<button type="button" className="btn btn-outline-dark btn-sm" onClick={clearFilters}>Clear filters</button>}
      />
    );
  else if (desktop)
    body = (
      <div className="table-responsive adm-table-wrap">
        <table className="table table-hover align-middle adm-table mb-0">
          <thead>
            <tr>
              {bulk.length > 0 && (
                <th scope="col" className="adm-check">
                  <Form.Check
                    aria-label={`Select all ${noun[1]} on this page`}
                    checked={allOnPage}
                    onChange={(e) => setSelected((s) => (e.target.checked ? [...new Set([...s, ...view.map(rowId)])] : s.filter((id) => !view.some((r) => rowId(r) === id))))}
                  />
                </th>
              )}
              {visible.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`${c.hideBelow ? `d-none d-${c.hideBelow}-table-cell` : ''} ${c.align === 'end' ? 'text-end' : ''}`}
                  aria-sort={sortKey === c.key ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {c.sort ? (
                    <button type="button" className="adm-sort" onClick={() => toggleSort(c.key)}>
                      {c.label}
                      <Icon name={sortKey === c.key ? (dir === 'asc' ? 'arrowUp' : 'arrowDown') : 'chevronDown'} size={14} className={sortKey === c.key ? '' : 'opacity-50'} />
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
              {actions.length > 0 && <th scope="col" className="text-end"><span className="visually-hidden">Actions</span></th>}
            </tr>
          </thead>
          <tbody>
            {view.map((r) => {
              const id = rowId(r);
              return (
                <tr key={id} className={selected.includes(id) ? 'is-selected' : ''}>
                  {bulk.length > 0 && (
                    <td className="adm-check">
                      <Form.Check aria-label={`Select ${noun[0]} ${id}`} checked={selected.includes(id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, id] : s.filter((x) => x !== id)))} />
                    </td>
                  )}
                  {visible.map((c) =>
                    c.mobile === 'title' ? (
                      <th key={c.key} scope="row" className="fw-normal">
                        {onRowOpen ? <Link to={onRowOpen(r)} className="adm-row-link">{c.render(r)}</Link> : c.render(r)}
                      </th>
                    ) : (
                      <td key={c.key} className={`${c.hideBelow ? `d-none d-${c.hideBelow}-table-cell` : ''} ${c.align === 'end' ? 'text-end' : ''}`}>
                        {c.render(r)}
                      </td>
                    ),
                  )}
                  {actions.length > 0 && <td className="text-end">{rowMenu(r)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  else
    body = (
      <ul className="adm-cards list-unstyled mb-0">
        {view.map((r) => {
          const id = rowId(r);
          const title = columns.find((c) => c.mobile === 'title') ?? columns[0];
          return (
            <li key={id} className={`adm-mcard ${selected.includes(id) ? 'is-selected' : ''}`}>
              <div className="d-flex align-items-start gap-2">
                {bulk.length > 0 && (
                  <Form.Check className="mt-1" aria-label={`Select ${noun[0]} ${id}`} checked={selected.includes(id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, id] : s.filter((x) => x !== id)))} />
                )}
                <div className="flex-grow-1 min-w-0 fw-semibold">
                  {onRowOpen ? <Link to={onRowOpen(r)} className="adm-row-link">{title.render(r)}</Link> : title.render(r)}
                </div>
                {actions.length > 0 && rowMenu(r)}
              </div>
              <dl className="adm-mcard-fields">
                {columns.filter((c) => c !== title && c.mobile !== 'hide' && !hidden.includes(c.key)).map((c) => (
                  <div key={c.key}>
                    <dt>{c.label}</dt>
                    <dd>{c.render(r)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="adm-card adm-list">
      {toolbar}
      {selected.length > 0 && bulk.length > 0 && (
        <div className="adm-bulkbar" role="region" aria-label="Bulk actions">
          <strong>{selected.length} selected</strong>
          {bulk.map((b) => (
            <button type="button" key={b.label} className={`btn btn-sm ${b.danger ? 'btn-outline-danger' : 'btn-outline-light'}`} onClick={async () => { await b.run(selRows); }}>
              <Icon name={b.icon} size={16} /> {b.label}
            </button>
          ))}
          <button type="button" className="btn btn-link btn-sm ms-auto" onClick={() => setSelected([])}>Clear selection</button>
        </div>
      )}
      {body}
      {!loading && !error && filtered.length > 0 && (
        <div className="adm-pager">
          <span className="small text-muted-2" aria-live="polite">
            {(page - 1) * size + 1}–{Math.min(page * size, filtered.length)} of {plural(filtered.length, noun[0], noun[1])}
            {activeFilters > 0 && rows.length !== filtered.length && <> (filtered from {rows.length.toLocaleString('en-MY')})</>}
          </span>
          <div className="d-flex align-items-center gap-2 ms-auto">
            <Form.Select size="sm" aria-label="Rows per page" value={size} onChange={(e) => set({ size: e.target.value })} className="w-auto">
              {[10, 25, 50].map((n) => <option key={n} value={n}>{n} rows</option>)}
            </Form.Select>
            {pages > 1 && (
              <Pagination size="sm" className="mb-0" aria-label="Pages">
                <Pagination.Prev disabled={page === 1} onClick={() => set({ page: page - 1 })} aria-label="Previous page" />
                {pageWindow(page, pages).map((p, i) =>
                  p === 0 ? <Pagination.Ellipsis key={`e${i}`} disabled /> : (
                    <Pagination.Item key={p} active={p === page} onClick={() => set({ page: p })} aria-label={`Page ${p}`} aria-current={p === page ? 'page' : undefined}>
                      {p}
                    </Pagination.Item>
                  ),
                )}
                <Pagination.Next disabled={page === pages} onClick={() => set({ page: page + 1 })} aria-label="Next page" />
              </Pagination>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function pageWindow(p: number, n: number): number[] {
  if (n <= 5) return Array.from({ length: n }, (_, i) => i + 1);
  const s = new Set([1, n, p - 1, p, p + 1].filter((x) => x >= 1 && x <= n));
  const sorted = [...s].sort((a, b) => a - b);
  const out: number[] = [];
  sorted.forEach((x, i) => {
    if (i && x - sorted[i - 1] > 1) out.push(0);
    out.push(x);
  });
  return out;
}

/** Key–value list for detail pages and drawers. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="adm-facts">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Reads a local image file as a data URL (no upload anywhere). Refuses files over 400 KB. */
export function readImage(file: File): Promise<string> {
  return new Promise((res, rej) => {
    if (!file.type.startsWith('image/')) return rej(new Error('Choose an image file (PNG, JPG or WebP).'));
    if (file.size > 400_000) return rej(new Error('Choose an image under 400 KB, so it fits in browser storage.'));
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(new Error('That file couldn’t be read.'));
    fr.readAsDataURL(file);
  });
}
