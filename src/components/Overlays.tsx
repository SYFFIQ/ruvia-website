import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Offcanvas from 'react-bootstrap/Offcanvas';
import Modal from 'react-bootstrap/Modal';
import ProgressBar from 'react-bootstrap/ProgressBar';
import Toast from 'react-bootstrap/Toast';
import ToastContainer from 'react-bootstrap/ToastContainer';
import { PRODUCTS, formatRM } from '../data/products';
import { shippingRates } from '../data/catalogue';
import { RECIPES } from '../data/recipes';
import { searchCatalogue, useCart, useUI, type Toast as ToastData } from '../state/store';
import { useReducedMotion } from '../lib/env';
import { bundleKinds, Fade, Qty, useRemoveLine } from './Commerce';
import { VisualFrame } from './ProductVisual';
import { Btn } from './Btn';
import { IconCheck, IconClose, IconSearch, IconSpark } from './Icons';

/** One line and a thin bar: "RM 12.00 more for free delivery". */
export function FreeShipping() {
  const { toFreeShipping, subtotal, discount } = useCart();
  const pct = toFreeShipping <= 0 ? 100 : Math.min(100, ((subtotal - discount) / shippingRates().freeOver) * 100);
  return (
    <div className="free-ship">
      <p className="small">
        {toFreeShipping > 0 ? (
          <><strong className="tabular">{formatRM(toFreeShipping)}</strong> more for free delivery</>
        ) : (
          <span className="text-success-ink fw-semibold d-inline-flex align-items-center gap-1"><IconCheck width={16} /> Free delivery unlocked</span>
        )}
      </p>
      <ProgressBar now={pct} aria-label="Progress to free delivery" />
    </div>
  );
}

const ROW_EXIT = { opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, borderBottomWidth: 0 };

export function MiniCart() {
  const cart = useCart();
  const remove = useRemoveLine();
  const reduced = useReducedMotion();
  const { lines, miniOpen, setMiniOpen, subtotal, lastAdded } = cart;
  const suggestion = PRODUCTS.find((p) => !lines.some((l) => l.slug === p.slug) && p.category !== 'bundles') ?? PRODUCTS[0];
  return (
    <Offcanvas show={miniOpen} onHide={() => setMiniOpen(false)} placement="end" aria-labelledby="mini-cart-title">
      <Offcanvas.Header closeButton>
        <Offcanvas.Title id="mini-cart-title">Your cart</Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body className="d-flex flex-column">
        {lines.length === 0 ? (
          <div className="my-auto text-center py-5">
            <h3 className="h4">Your cart is empty</h3>
            <p className="text-muted-2">Start with our bestselling shot, or browse everything.</p>
            <div className="d-flex gap-2 justify-content-center mt-3">
              <Btn to="/product/pure-rtd-shots" onClick={() => setMiniOpen(false)}>See PURE RTD Shots</Btn>
              <Btn to="/shop" variant="ghost" onClick={() => setMiniOpen(false)}>Shop all</Btn>
            </div>
          </div>
        ) : (
          <>
            <FreeShipping />
            <div className="mt-2">
              <AnimatePresence initial={false}>
                {lines.map((l) => (
                  <motion.div
                    key={l.key}
                    initial={reduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={reduced ? { opacity: 0 } : ROW_EXIT}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className={`mini-item overflow-hidden ${l.key === lastAdded ? 'is-new' : ''}`}
                  >
                    <VisualFrame kind={l.product.visual} bundle={bundleKinds(l.product)} title={l.product.name} slug={l.product.slug} sizes="80px" />
                    <div>
                      <Link to={`/product/${l.slug}`} className="text-ink text-decoration-none fw-semibold" onClick={() => setMiniOpen(false)}>
                        {l.product.name}
                      </Link>
                      {l.packLabel && <div className="small text-muted-2">{l.packLabel}</div>}
                      <div className="d-flex align-items-center gap-3 mt-2">
                        <Qty small value={l.qty} onChange={(v) => cart.setQty(l.key, v)} label={`Quantity of ${l.product.name}`} />
                        <button type="button" className="btn-link-plain small" onClick={() => remove(l.key)}>Remove</button>
                      </div>
                    </div>
                    <Fade value={l.unit * l.qty} className="price">{formatRM(l.unit * l.qty)}</Fade>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
            <div className="rv-card mt-4 d-flex align-items-center gap-3">
              <div style={{ width: 56 }}><VisualFrame kind={suggestion.visual} title={suggestion.name} slug={suggestion.slug} sizes="56px" /></div>
              <div className="flex-grow-1">
                <div className="small text-muted-2">Pairs well</div>
                <div className="fw-semibold">{suggestion.name}</div>
                <div className="small price">{formatRM(suggestion.price)}</div>
              </div>
              <button type="button" className="add-btn is-compact" onClick={() => cart.add(suggestion.slug, { silent: true })} aria-label={`Add ${suggestion.name}`}>+</button>
            </div>
            <div className="mt-auto pt-4">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <span className="text-muted-2">Subtotal</span>
                <Fade value={subtotal} className="price fs-4">{formatRM(subtotal)}</Fade>
              </div>
              <div className="d-grid gap-2">
                <Btn to="/checkout" size="lg" className="w-100" onClick={() => setMiniOpen(false)}>Checkout</Btn>
                <Btn to="/cart" variant="ghost" className="w-100" onClick={() => setMiniOpen(false)}>View cart</Btn>
              </div>
            </div>
          </>
        )}
      </Offcanvas.Body>
    </Offcanvas>
  );
}

export function SearchOverlay() {
  const { searchOpen, setSearchOpen } = useUI();
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!searchOpen) setQ('');
  }, [searchOpen]);
  const results = searchCatalogue(q).slice(0, 6);
  const recipes = q.trim() ? RECIPES.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 3) : [];
  const go = (to: string) => {
    setSearchOpen(false);
    nav(to);
  };
  return (
    <Modal show={searchOpen} onHide={() => setSearchOpen(false)} fullscreen className="search-modal" onEntered={() => input.current?.focus()} aria-label="Search">
      <Modal.Body>
        <div className="container" style={{ maxWidth: 880, paddingTop: '6vh' }}>
          <div className="d-flex justify-content-end">
            <button type="button" className="icon-btn" onClick={() => setSearchOpen(false)} aria-label="Close search"><IconClose /></button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) go(`/shop?q=${encodeURIComponent(q.trim())}`);
            }}
            role="search"
          >
            <label htmlFor="site-search" className="visually-hidden">Search products and recipes</label>
            <div className="d-flex align-items-center gap-3">
              <IconSearch width={28} height={28} className="text-muted-2 flex-shrink-0" />
              <input id="site-search" ref={input} className="form-control search-input" placeholder="Search serum, shots, paste…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
            </div>
          </form>
          {!q.trim() ? (
            <div className="mt-5">
              <p className="text-muted-2 mb-3">Popular right now</p>
              <div className="d-flex flex-wrap gap-2">
                {['Serum', 'Shots', 'Fruit Paste', 'Sunscreen', 'Gummies', 'Bundles'].map((t) => (
                  <button key={t} type="button" className="chip" onClick={() => setQ(t)}>
                    <IconSpark /> {t}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-4" aria-live="polite">
              {results.length === 0 && recipes.length === 0 && (
                <p className="text-muted-2 mt-4">Nothing matches "{q}". Try a product type, like "serum" or "sauce".</p>
              )}
              <div className="d-grid gap-1">
                {results.map((p) => (
                  <a key={p.slug} href={`#/product/${p.slug}`} onClick={(e) => { e.preventDefault(); go(`/product/${p.slug}`); }} className="search-result">
                    <VisualFrame kind={p.visual} bundle={bundleKinds(p)} title={p.name} slug={p.slug} sizes="120px" />
                    <span>
                      <span className="d-block fw-semibold">{p.name}</span>
                      <span className="small text-muted-2">{p.short}</span>
                    </span>
                    <span className="price">{formatRM(p.price)}</span>
                  </a>
                ))}
              </div>
              {recipes.length > 0 && (
                <div className="mt-4">
                  <p className="text-muted-2 small mb-2">Recipes</p>
                  {recipes.map((r) => (
                    <a key={r.slug} href={`#/recipes/${r.slug}`} onClick={(e) => { e.preventDefault(); go(`/recipes/${r.slug}`); }} className="search-result" style={{ gridTemplateColumns: '1fr auto' }}>
                      <span className="fw-semibold">{r.name}</span>
                      <span className="small text-muted-2">{r.minutes} min</span>
                    </a>
                  ))}
                </div>
              )}
              {results.length > 0 && (
                <button type="button" className="btn-link-plain mt-4" onClick={() => go(`/shop?q=${encodeURIComponent(q.trim())}`)}>
                  See all results for "{q}"
                </button>
              )}
            </div>
          )}
        </div>
      </Modal.Body>
    </Modal>
  );
}

/** A small red dot that arcs from the Add button to the cart in 400 ms. Skipped with reduced motion. */
export function FlyLayer() {
  const { flies, landFly } = useUI();
  return (
    <AnimatePresence>
      {flies.map((f) => {
        const t = document.getElementById('cart-target')?.getBoundingClientRect();
        const tx = t ? t.left + t.width / 2 : window.innerWidth - 60;
        const ty = t ? t.top + t.height / 2 : 40;
        return (
          <motion.span
            key={f.id}
            className="fly-dot"
            initial={{ x: f.x, y: f.y, scale: 1, opacity: 1 }}
            animate={{ x: [f.x, (f.x + tx) / 2, tx], y: [f.y, Math.min(f.y, ty) - 80, ty], scale: [1, 1, 0.6] }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            onAnimationComplete={() => landFly(f.id)}
            aria-hidden
          />
        );
      })}
    </AnimatePresence>
  );
}

/** Hides itself after 5 s; the timer pauses while the pointer or focus is on the toast. */
function ToastItem({ t, onClose }: { t: ToastData; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(5000);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (paused) return;
    const start = Date.now();
    const timer = window.setTimeout(() => close.current(), left.current);
    return () => {
      window.clearTimeout(timer);
      left.current -= Date.now() - start;
    };
  }, [paused]);
  return (
    <Toast
      onClose={onClose}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Toast.Body className="d-flex align-items-center gap-2">
        <IconCheck width={18} className={t.tone === 'info' ? 'text-muted-2 flex-shrink-0' : 'text-success-ink flex-shrink-0'} />
        <span className="me-auto">{t.text}</span>
        {t.action && (
          <button
            type="button"
            className="btn-link-plain small"
            onClick={() => {
              t.action!.run();
              onClose();
            }}
          >
            {t.action.label}
          </button>
        )}
        <button type="button" className="btn-close" onClick={onClose} aria-label="Dismiss" />
      </Toast.Body>
    </Toast>
  );
}

export function Toasts() {
  const { toasts, dismiss } = useUI();
  return (
    <ToastContainer position="bottom-start" className="p-3 position-fixed" style={{ zIndex: 2300 }} aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} onClose={() => dismiss(t.id)} />
      ))}
    </ToastContainer>
  );
}
