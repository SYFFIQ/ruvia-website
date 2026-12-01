// Admin shell: left sidebar (three modes), fixed top bar, guards and 403.
//   ≥ 1200 px  fixed sidebar, 260 px, can shrink to a 72 px icon rail (remembered)
//   768–1199   72 px icon rail with tooltips; expands over the content on click
//   < 768      hidden; the menu button opens it as an Offcanvas drawer
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Badge, Dropdown, Form, Modal, Offcanvas, OverlayTrigger, Tooltip } from 'react-bootstrap';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { GacMark } from '../components/Icons';
import { store, useMedia } from '../lib/env';
import { useAdmin, useAttention } from './db';
import { Icon } from './icons';
import { NAV, ROLE_LABEL, can, navFor, type ModuleId, type NavItem, type Op } from './perms';
import { ConfirmProvider, Toasts, fmtDate, rm } from './ui';
import { PasswordForm } from './pages/Users';

export const STOREFRONT = '/';

export function Root() {
  return (
    <ConfirmProvider>
      <Outlet />
      <Toasts />
    </ConfirmProvider>
  );
}

// ───────────────────────────── Guards ─────────────────────────────
export function RequireAuth() {
  const { me, phase, reload } = useAdmin();
  const loc = useLocation();
  if (phase === 'loading') return <div className="adm-status-page" aria-busy="true"><p className="text-muted-2" role="status">Loading Ruvia Admin…</p></div>;
  if (phase === 'offline')
    return (
      <div className="adm-status-page">
        <h1>Ruvia Admin can’t reach the store</h1>
        <p className="text-muted-2">Check your connection, then try again.</p>
        <button type="button" className="btn btn-primary" onClick={() => void reload()}>Try again</button>
      </div>
    );
  if (!me) return <Navigate to={`/admin/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <Shell />;
}

export function RequireModule({ id, op = 'R', children }: { id: ModuleId; op?: Op; children: ReactNode }) {
  const { me } = useAdmin();
  return can(me?.role, id, op) ? <>{children}</> : <Forbidden />;
}

export function Forbidden() {
  const { me } = useAdmin();
  return (
    <div className="adm-status-page">
      <p className="adm-status-code">403</p>
      <h1>You don’t have access to this page</h1>
      <p className="text-muted-2">
        Your role, {me ? ROLE_LABEL[me.role] : 'signed out'}, can’t open it. Ask a Super Admin if you need it.
      </p>
      <Link to="/admin" className="btn btn-primary">Back to the dashboard</Link>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="adm-status-page">
      <p className="adm-status-code">404</p>
      <h1>This page doesn’t exist</h1>
      <p className="text-muted-2">The link may be old, or the record was deleted.</p>
      <Link to="/admin" className="btn btn-primary">Back to the dashboard</Link>
    </div>
  );
}

// ───────────────────────────── Shell ─────────────────────────────
function Shell() {
  const xl = useMedia('(min-width: 1200px)');
  const md = useMedia('(min-width: 768px)');
  const [collapsed, setCollapsed] = useState(() => store.get('ruvia-admin-sidebar', false));
  const [railOpen, setRailOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const loc = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => store.set('ruvia-admin-sidebar', collapsed), [collapsed]);
  // On every page change: close the overlays, go to the top and put focus on the page.
  useEffect(() => {
    setRailOpen(false);
    setDrawer(false);
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [loc.pathname]);
  useEffect(() => {
    if (!railOpen) return;
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setRailOpen(false);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [railOpen]);

  const mode = xl ? (collapsed ? 'rail' : 'full') : md ? (railOpen ? 'over' : 'rail') : 'drawer';
  const toggle = () => (xl ? setCollapsed((c) => !c) : md ? setRailOpen((o) => !o) : setDrawer(true));
  const menuLabel = xl ? (collapsed ? 'Expand sidebar' : 'Collapse sidebar') : md ? (railOpen ? 'Close menu' : 'Open menu') : 'Open menu';

  return (
    <div className={`adm adm-mode-${mode} ${xl && collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#adm-main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      {mode !== 'drawer' && (
        <aside className="adm-side" data-bs-theme="dark">
          <SideNav compact={mode === 'rail'} onToggle={toggle} toggleLabel={menuLabel} />
        </aside>
      )}
      {mode === 'over' && <div className="adm-scrim" onClick={() => setRailOpen(false)} aria-hidden />}
      <Offcanvas show={drawer && mode === 'drawer'} onHide={() => setDrawer(false)} placement="start" className="adm-drawer" data-bs-theme="dark" aria-label="Admin menu">
        <SideNav compact={false} onToggle={() => setDrawer(false)} toggleLabel="Close menu" drawer />
      </Offcanvas>
      <div className="adm-body">
        <TopBar onMenu={toggle} menuLabel={menuLabel} menuExpanded={mode === 'full' || mode === 'over' || drawer} />
        <main id="adm-main" ref={main} tabIndex={-1} className="adm-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

// ───────────────────────────── Sidebar ─────────────────────────────
function SideNav({ compact, onToggle, toggleLabel, drawer }: { compact: boolean; onToggle: () => void; toggleLabel: string; drawer?: boolean }) {
  const { me, signOut } = useAdmin();
  const attention = useAttention();
  const loc = useLocation();
  const nav = useNavigate();
  const active = navFor(loc.pathname);
  const [closed, setClosed] = useState<string[]>([]);
  const groups = useMemo(() => NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(me?.role, i.id)) })).filter((g) => g.items.length), [me?.role]);

  const badge = (i: NavItem) => (i.badge ? attention[i.badge] : 0);
  const badgeLabel = (i: NavItem, n: number) =>
    i.badge === 'orders' ? `${n} orders to action` : i.badge === 'reviews' ? `${n} reviews awaiting approval` : `${n} low-stock items`;

  const link = (i: NavItem) => {
    const n = badge(i);
    const el = (
      <NavLink to={i.to} end={i.to === '/admin'} className={({ isActive }) => `adm-nav-link ${isActive || active?.item.id === i.id ? 'active' : ''}`} aria-current={active?.item.id === i.id ? 'page' : undefined} aria-label={compact ? (n ? `${i.label}, ${badgeLabel(i, n)}` : i.label) : undefined}>
        <Icon name={i.icon} />
        {!compact && <span className="adm-nav-label">{i.label}</span>}
        {n > 0 && (compact ? <span className="adm-nav-dot" aria-hidden /> : <span className="adm-nav-badge" aria-label={badgeLabel(i, n)}>{n}</span>)}
      </NavLink>
    );
    return (
      <li key={i.id}>
        {compact ? (
          <OverlayTrigger placement="right" overlay={<Tooltip id={`tt-${i.id}`}>{i.label}{n ? ` · ${n}` : ''}</Tooltip>}>
            {el}
          </OverlayTrigger>
        ) : (
          el
        )}
      </li>
    );
  };

  return (
    <nav className={`adm-nav ${compact ? 'is-compact' : ''}`} aria-label="Admin">
      <div className="adm-brand">
        <Link to="/admin" className="adm-brand-link" aria-label="Ruvia Admin, dashboard">
          <GacMark width={30} height={30} />
          {!compact && <span className="adm-wordmark">Ruvia <span>Admin</span></span>}
        </Link>
        {!compact && (
          <button type="button" className="btn btn-icon ms-auto" onClick={onToggle} aria-label={toggleLabel} title={toggleLabel}>
            <Icon name={drawer ? 'close' : 'chevronLeft'} />
          </button>
        )}
      </div>
      {compact && (
        <button type="button" className="btn btn-icon adm-expand" onClick={onToggle} aria-label={toggleLabel} title={toggleLabel}>
          <Icon name="chevronRight" />
        </button>
      )}
      <div className="adm-nav-scroll">
        {groups.map((g) => {
          const open = compact || g.id === active?.group.id || !closed.includes(g.id);
          return (
            <div key={g.id} className="adm-nav-group">
              {compact ? (
                <span className="adm-nav-rule" aria-hidden />
              ) : (
                <button
                  type="button"
                  className="adm-nav-head"
                  aria-expanded={open}
                  aria-controls={`grp-${g.id}`}
                  onClick={() => setClosed((c) => (c.includes(g.id) ? c.filter((x) => x !== g.id) : [...c, g.id]))}
                  disabled={g.id === active?.group.id}
                >
                  {g.label}
                  <Icon name={open ? 'chevronUp' : 'chevronDown'} size={14} />
                </button>
              )}
              {open && <ul id={`grp-${g.id}`} className="list-unstyled mb-0">{g.items.map(link)}</ul>}
            </div>
          );
        })}
      </div>
      <div className="adm-nav-foot">
        <a href={STOREFRONT} className="adm-nav-link" target="_blank" rel="noopener" aria-label={compact ? 'View storefront (opens in a new tab)' : undefined}>
          <Icon name="external" />
          {!compact && <span className="adm-nav-label">View storefront</span>}
        </a>
        <button type="button" className="adm-nav-link" onClick={async () => { await signOut(); nav('/admin/login'); }} aria-label={compact ? 'Sign out' : undefined}>
          <Icon name="logout" />
          {!compact && <span className="adm-nav-label">Sign out</span>}
        </button>
      </div>
    </nav>
  );
}

// ───────────────────────────── Top bar ─────────────────────────────
function TopBar({ onMenu, menuLabel, menuExpanded }: { onMenu: () => void; menuLabel: string; menuExpanded: boolean }) {
  const { me, signOut, theme, setTheme, samples } = useAdmin();
  const [pwOpen, setPwOpen] = useState(false);
  const loc = useLocation();
  const nav = useNavigate();
  const crumb = navFor(loc.pathname);
  const lg = useMedia('(min-width: 992px)');
  const [searchOpen, setSearchOpen] = useState(false);
  if (!me) return null;

  return (
    <header className="adm-top">
      <button type="button" className="btn btn-icon" onClick={onMenu} aria-label={menuLabel} aria-expanded={menuExpanded}>
        <Icon name="menu" />
      </button>
      <nav aria-label="Breadcrumb" className="adm-crumb min-w-0">
        <ol className="breadcrumb mb-0 flex-nowrap">
          {crumb && crumb.item.id !== 'dashboard' && <li className="breadcrumb-item d-none d-sm-block">{crumb.group.label}</li>}
          <li className="breadcrumb-item active text-truncate" aria-current="page">{crumb?.item.label ?? 'Admin'}</li>
        </ol>
      </nav>
      {samples > 0 && (
        <span className="adm-sample" title="The database still holds sample orders, customers and reviews. A Super Admin can remove them in Settings.">
          Sample<span className="d-none d-sm-inline"> data</span>
        </span>
      )}
      <div className="adm-top-end">
        {lg ? (
          <GlobalSearch />
        ) : (
          <button type="button" className="btn btn-icon" aria-label="Search" onClick={() => setSearchOpen(true)}>
            <Icon name="search" />
          </button>
        )}
        <Notifications />
        <Dropdown align="end">
          <Dropdown.Toggle as="button" type="button" className="adm-profile no-caret" aria-label={`Account menu: ${me.name}, ${ROLE_LABEL[me.role]}`}>
            <span className="adm-avatar" aria-hidden>{me.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
            <span className="d-none d-md-flex flex-column text-start lh-sm">
              <span className="fw-semibold small">{me.name.split(' ').slice(0, 2).join(' ')}</span>
              <span className="adm-role">{ROLE_LABEL[me.role]}</span>
            </span>
            <Icon name="chevronDown" size={16} className="d-none d-md-block" />
          </Dropdown.Toggle>
          <Dropdown.Menu className="adm-menu">
            <div className="px-3 py-2">
              <div className="fw-semibold">{me.name}</div>
              <div className="small text-muted-2">{me.email}</div>
              <Badge bg="" className="adm-chip is-neutral mt-2">{ROLE_LABEL[me.role]}</Badge>
            </div>
            <Dropdown.Divider />
            <div className="px-3 py-1">
              <Form.Check
                type="switch"
                id="theme-switch"
                label="Dark mode"
                checked={theme === 'dark'}
                onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
              />
            </div>
            <Dropdown.Item as="button" onClick={() => setPwOpen(true)}>
              <Icon name="lock" size={16} /> Change password
            </Dropdown.Item>
            <Dropdown.Item href={STOREFRONT} target="_blank" rel="noopener">
              <Icon name="external" size={16} /> View storefront
            </Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item as="button" onClick={async () => { await signOut(); nav('/admin/login'); }}>
              <Icon name="logout" size={16} /> Sign out
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </div>
      {pwOpen && <PasswordForm u={me} self onClose={() => setPwOpen(false)} />}
      <Modal show={searchOpen} onHide={() => setSearchOpen(false)} fullscreen="md-down" aria-label="Search the admin">
        <Modal.Header closeButton><Modal.Title className="h5">Search</Modal.Title></Modal.Header>
        <Modal.Body><GlobalSearch inModal onPick={() => setSearchOpen(false)} /></Modal.Body>
      </Modal>
    </header>
  );
}

function GlobalSearch({ inModal, onPick }: { inModal?: boolean; onPick?: () => void }) {
  const { db, me } = useAdmin();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const t = q.trim().toLowerCase();
  const results = useMemo(() => {
    if (t.length < 2) return [];
    const out: { to: string; label: string; meta: string; kind: string }[] = [];
    if (can(me?.role, 'products'))
      db.products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(t)).slice(0, 4).forEach((p) => out.push({ to: `/admin/products/${p.id}`, label: p.name, meta: p.sku, kind: 'Product' }));
    if (can(me?.role, 'orders'))
      db.orders.filter((o) => o.id.toLowerCase().includes(t) || db.customers.find((c) => c.id === o.customerId)?.name.toLowerCase().includes(t)).slice(0, 4).forEach((o) =>
        out.push({ to: `/admin/orders/${o.id}`, label: o.id, meta: `${rm(o.total)} · ${fmtDate(o.createdAt)}`, kind: 'Order' }),
      );
    if (can(me?.role, 'customers'))
      db.customers.filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(t)).slice(0, 4).forEach((c) => out.push({ to: `/admin/customers/${c.id}`, label: c.name, meta: c.email, kind: 'Customer' }));
    return out;
  }, [t, db, me?.role]);
  const go = (to: string) => {
    nav(to);
    setQ('');
    setOpen(false);
    onPick?.();
  };
  return (
    <div className={`adm-gsearch ${inModal ? 'in-modal' : ''}`} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOpen(false)}>
      <Icon name="search" size={18} />
      <Form.Control
        type="search"
        placeholder="Search products, orders, customers"
        aria-label="Search products, orders and customers"
        value={q}
        autoFocus={inModal}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) go(results[0].to); if (e.key === 'Escape') setOpen(false); }}
      />
      {(open || inModal) && t.length >= 2 && (
        <div className="adm-gresults" role="region" aria-label="Search results" aria-live="polite">
          {results.length ? (
            <ul className="list-unstyled mb-0">
              {results.map((r) => (
                <li key={r.kind + r.to}>
                  <button type="button" onClick={() => go(r.to)}>
                    <span className="adm-chip is-neutral">{r.kind}</span>
                    <span className="min-w-0">
                      <span className="d-block text-truncate fw-semibold">{r.label}</span>
                      <span className="d-block small text-muted-2 text-truncate">{r.meta}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small text-muted-2 m-3">Nothing matches “{q}”.</p>
          )}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { me } = useAdmin();
  const a = useAttention();
  const items = [
    can(me?.role, 'orders') && a.orders > 0 && { to: '/admin/orders?status=open', text: `${a.orders} orders need action`, icon: 'receipt' as const },
    can(me?.role, 'inventory') && a.stock > 0 && { to: '/admin/inventory?level=low', text: `${a.stock} products under their reorder level`, icon: 'layers' as const },
    can(me?.role, 'reviews') && a.reviews > 0 && { to: '/admin/reviews?status=Pending', text: `${a.reviews} reviews awaiting approval`, icon: 'star' as const },
  ].filter(Boolean) as { to: string; text: string; icon: 'receipt' | 'layers' | 'star' }[];
  return (
    <Dropdown align="end">
      <Dropdown.Toggle as="button" type="button" className="btn btn-icon no-caret position-relative" aria-label={`Notifications: ${items.length} need attention`}>
        <Icon name="bell" />
        {items.length > 0 && <span className="adm-bell-dot" aria-hidden>{items.length}</span>}
      </Dropdown.Toggle>
      <Dropdown.Menu className="adm-menu adm-notes">
        <Dropdown.Header>Needs attention</Dropdown.Header>
        {items.length ? (
          items.map((i) => (
            <Dropdown.Item key={i.to} as={Link} to={i.to} className="d-flex gap-2 align-items-center">
              <Icon name={i.icon} size={18} /> {i.text}
            </Dropdown.Item>
          ))
        ) : (
          <p className="small text-muted-2 px-3 mb-2">All clear. Nothing needs action.</p>
        )}
      </Dropdown.Menu>
    </Dropdown>
  );
}
