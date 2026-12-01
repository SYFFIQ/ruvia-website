import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { Link, useLocation } from 'react-router-dom';
import Breadcrumb from 'react-bootstrap/Breadcrumb';
import { formatRM, productBySlug, type Goal, type Product, type VisualKind } from '../data/products';
import { useCart, useUI } from '../state/store';
import { isListed, stockLeft } from '../data/catalogue';
import { useReducedMotion } from '../lib/env';
import { IconCheck, IconClose, IconLeaf, IconPlus, IconStar } from './Icons';
import { VisualFrame } from './ProductVisual';
import { launchFlight } from './SharedFlight';
import { SplitText } from './Motion';
import { isStoryRoute } from '../lib/entrances';

export const bundleKinds = (p: Product): VisualKind[] | undefined =>
  p.bundle?.map((s) => productBySlug(s)?.visual).filter(Boolean) as VisualKind[] | undefined;

/** Short benefit tag for cards, from the product's first goal. */
const GOAL_TAG: Record<Goal, string> = { skin: 'Skin', eyes: 'Eyes', energy: 'Energy', cooking: 'Kitchen', uv: 'Sun care' };
export const goalTag = (p: Product) => (p.goals.length ? GOAL_TAG[p.goals[0]] : undefined);

/** Stock note for cards and the product page (stock comes from Ruvia Admin). */
export function stockNote(slug: string): { text: string; tone: 'out' | 'low' | 'ok' } | null {
  if (!isListed(slug)) return { text: 'Not available right now', tone: 'out' };
  const left = stockLeft(slug);
  if (left === null) return null;
  if (left === 0) return { text: 'Out of stock', tone: 'out' };
  if (left <= 5) return { text: `Only ${left} left`, tone: 'low' };
  return { text: 'In stock', tone: 'ok' };
}
export const STOCK_CLASS = { out: 'text-muted-2', low: 'text-action', ok: 'text-success-ink' } as const;

/** Lowest price, and whether the product has pack sizes (shown as "from RM x"). */
export const fromPrice = (p: Product) => (p.packs?.length ? { value: Math.min(...p.packs.map((k) => k.price)), from: true } : { value: p.price, from: false });

export function Stars({ rating, reviews, compact = false }: { rating: number; reviews?: number; compact?: boolean }) {
  return (
    <span className="stars" aria-label={`Rated ${rating} out of 5${reviews ? ` from ${reviews} reviews` : ''}`}>
      <IconStar />
      <span className="tabular text-ink">{rating.toFixed(1)}</span>
      {reviews !== undefined && <span>({compact ? reviews : `${reviews} reviews`})</span>}
    </span>
  );
}

export function Qty({ value, onChange, min = 1, max = 99, small = false, label = 'Quantity' }: { value: number; onChange: (v: number) => void; min?: number; max?: number; small?: boolean; label?: string }) {
  return (
    <div className={`qty ${small ? 'qty-sm' : ''}`} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease quantity">−</button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity">+</button>
    </div>
  );
}

/** A number that crossfades in 150 ms when it changes (prices and totals). */
export function Fade({ value, className = '', children }: { value: string | number; className?: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <span className={`d-inline-grid ${className}`} style={{ gridTemplateAreas: '"v"' }}>
      <AnimatePresence initial={false}>
        <motion.span
          key={value}
          style={{ gridArea: 'v' }}
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Add-to-cart button: turns into "Added" for a moment and sends a dot to the cart. */
export function AddButton({ slug, pack, qty = 1, compact = false, label = 'Add to cart', className = '' }: { slug: string; pack?: string; qty?: number; compact?: boolean; label?: string; className?: string }) {
  const { add } = useCart();
  const ref = useRef<HTMLButtonElement>(null);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const t = window.setTimeout(() => setAdded(false), 1600);
    return () => window.clearTimeout(t);
  }, [added]);
  const name = productBySlug(slug)?.name ?? 'item';
  const out = !isListed(slug) || stockLeft(slug) === 0;
  if (out)
    return (
      <button type="button" className={`add-btn ${compact ? 'is-compact' : ''} ${className}`} disabled aria-label={compact ? `${name} is out of stock` : undefined}>
        {compact ? <IconPlus /> : 'Out of stock'}
      </button>
    );
  return (
    <button
      ref={ref}
      type="button"
      className={`add-btn ${compact ? 'is-compact' : ''} ${added ? 'is-added' : ''} ${className}`}
      onClick={() => {
        if (add(slug, { pack, qty, from: ref.current })) setAdded(true);
      }}
      aria-label={compact ? `Add ${name} to cart` : undefined}
    >
      <Fade value={added ? 'ok' : 'add'}>
        <span className="d-inline-flex align-items-center gap-1">
          {added ? <IconCheck /> : <IconPlus />} {compact ? '' : added ? 'Added' : label}
        </span>
      </Fade>
    </button>
  );
}

export function Price({ value, compareAt, from = false, className = '' }: { value: number; compareAt?: number; from?: boolean; className?: string }) {
  return (
    <span className={`d-inline-flex align-items-baseline gap-2 ${className}`}>
      <span className="price">{from && <span className="fw-normal text-muted-2">from </span>}{formatRM(value)}</span>
      {compareAt && <span className="strike small">{formatRM(compareAt)}</span>}
    </span>
  );
}

/**
 * Flat product card. Order: image, name, one-line benefit, price, rating.
 * Hover swaps to the label view in 250 ms; on touch, dots or a swipe do the same.
 * Hover (or keyboard focus) also raises a benefits card over the image; on touch,
 * the leaf button opens it over the whole card, with its own Close button.
 * Its list describes the product link for screen readers.
 */
export function ProductCard({ p }: { p: Product }) {
  const [view, setView] = useState(0);
  const [tips, setTips] = useState(false);
  const tipsId = useId();
  const tipsOpener = useRef<HTMLButtonElement>(null);
  const tipsCloser = useRef<HTMLButtonElement>(null);
  const showTips = (open: boolean) => {
    setTips(open);
    // Focus follows: to Close when it opens, back to the leaf button when it closes.
    window.requestAnimationFrame(() => (open ? tipsCloser : tipsOpener).current?.focus());
  };
  const benefits = p.benefits.slice(0, 4);
  const save = p.compareAt ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  const price = fromPrice(p);
  const note = stockNote(p.slug);
  const views = ['Front', 'Label'];
  const pan = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 40 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return;
    setView((v) => (info.offset.x < 0 ? Math.min(views.length - 1, v + 1) : Math.max(0, v - 1)));
  };
  const media = useRef<HTMLDivElement>(null);
  const fly = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || !media.current) return;
    launchFlight(p.slug, p.visual, bundleKinds(p), media.current);
  };
  return (
    // No "View" cursor label here: it would sit on top of the benefits card.
    <motion.article className={`product-card ${tips ? 'tips-open' : ''}`} onPanEnd={pan} onPointerLeave={() => setView(0)}>
      <div className="pc-media" ref={media}>
        <div className={`pc-img ${view === 0 ? '' : 'is-hidden'} main`}>
          <VisualFrame kind={p.visual} bundle={bundleKinds(p)} title={p.name} slug={p.slug} />
        </div>
        <div className={`pc-img ${view === 1 ? '' : 'is-hidden'} alt`} aria-hidden>
          <VisualFrame kind={p.visual} bundle={bundleKinds(p)} className="closeup" slug={p.slug} view={1} title="" />
        </div>
        <div className="pc-dots" role="group" aria-label={`${p.name} images`}>
          {views.map((v, i) => (
            <button key={v} type="button" aria-pressed={view === i} aria-label={`Show ${v.toLowerCase()} view`} onClick={() => setView(i)} />
          ))}
        </div>
        {benefits.length > 0 && (
          <button type="button" ref={tipsOpener} className="pc-info" aria-expanded={tips} aria-controls={tipsId} onClick={() => showTips(!tips)}>
            <IconLeaf aria-hidden />
            <span className="visually-hidden">Show benefits of {p.name}</span>
          </button>
        )}
        <span className="pc-quick"><AddButton slug={p.slug} compact /></span>
      </div>
      {benefits.length > 0 && (
        <div className="pc-benefits" id={tipsId}>
          <p className="pc-benefits-title">
            <span>Benefits{p.size && <span className="pc-benefits-size"> · {p.size}</span>}</span>
            {tips && (
              <button type="button" ref={tipsCloser} className="pc-benefits-close" onClick={() => showTips(false)}>
                <IconClose aria-hidden />
                <span className="visually-hidden">Hide benefits of {p.name}</span>
              </button>
            )}
          </p>
          <ul>
            {benefits.map((b, i) => (
              <li key={b} style={{ '--i': i } as CSSProperties}>
                <IconCheck aria-hidden /> {b}
              </li>
            ))}
          </ul>
        </div>
      )}
      {save > 0 && <span className="badge-save">Save {save}%</span>}
      {goalTag(p) && <span className="tag">{goalTag(p)}</span>}
      <div className="pc-body">
        <h3 className="pc-name">
          <Link to={`/product/${p.slug}`} onClick={fly} aria-describedby={benefits.length ? tipsId : undefined}>{p.name}</Link>
        </h3>
        <p className="pc-desc">{p.short}</p>
        {note && note.tone !== 'ok' && <p className={`small fw-semibold mb-1 ${STOCK_CLASS[note.tone]}`}>{note.text}</p>}
        <div className="pc-foot">
          <Price value={price.value} compareAt={p.compareAt} from={price.from} />
          {p.reviews > 0 ? <Stars rating={p.rating} reviews={p.reviews} compact /> : <span className="small text-muted-2">New</span>}
        </div>
      </div>
    </motion.article>
  );
}

/** Page title block: breadcrumb, Unbounded title, one lead line. Readable as soon as the page appears. */
export function PageHero({
  crumbs,
  title,
  lead,
  children,
  aside,
}: {
  crumbs: { label: string; to?: string }[];
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  const story = isStoryRoute(useLocation().pathname);
  return (
    <header className="page-hero">
      <div className="container-wide">
        <Breadcrumb className="mb-3">
          {crumbs.map((c, i) =>
            c.to ? (
              <Breadcrumb.Item key={i} linkAs={Link as never} linkProps={{ to: c.to }}>
                {c.label}
              </Breadcrumb.Item>
            ) : (
              <Breadcrumb.Item key={i} active>
                {c.label}
              </Breadcrumb.Item>
            ),
          )}
        </Breadcrumb>
        <div className="row g-4 align-items-end">
          <div className="col-lg-8">
            <h1 className="mb-0">{story && typeof title === 'string' ? <SplitText text={title} /> : title}</h1>
            {lead && <p className="lead mt-3 mb-0">{lead}</p>}
            {children}
          </div>
          {aside && <div className="col-lg-4">{aside}</div>}
        </div>
      </div>
    </header>
  );
}

/** Remove a cart line and offer Undo in the toast. */
export function useRemoveLine() {
  const cart = useCart();
  const { toast } = useUI();
  return (key: string) => {
    const line = cart.lines.find((l) => l.key === key);
    if (!line) return;
    cart.remove(key);
    toast(`Removed ${line.product.name}`, 'info', {
      label: 'Undo',
      run: () => cart.add(line.slug, { pack: line.pack, qty: line.qty, silent: true }),
    });
  };
}

export const ratingBars = (reviews: number, rating: number) => {
  const f5 = Math.min(0.88, Math.max(0.45, (rating - 3.6) / 1.45));
  const f4 = (1 - f5) * 0.62;
  const f3 = (1 - f5 - f4) * 0.55;
  const f2 = (1 - f5 - f4 - f3) * 0.55;
  const counts = [f5, f4, f3, f2].map((f) => Math.round(reviews * f));
  return [...counts, Math.max(0, reviews - counts.reduce((a, b) => a + b, 0))];
};
