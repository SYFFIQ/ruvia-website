import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import Form from 'react-bootstrap/Form';
import Offcanvas from 'react-bootstrap/Offcanvas';
import { CATEGORIES, GOALS, PRODUCTS, type CategoryId, type Goal } from '../data/products';
import { PageHero, ProductCard } from '../components/Commerce';
import { Btn } from '../components/Btn';
import { IconClose, IconSearch } from '../components/Icons';
import { useReducedMotion } from '../lib/env';
import { useCatalogue } from '../data/catalogue';

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'rating';
type Format = 'all' | 'single' | 'bundle';
const MAX_PRICE = 130;
const TWEEN = { duration: 0.3, ease: 'easeOut' } as const;

function Filters({
  goals,
  toggleGoal,
  max,
  setMax,
  format,
  setFormat,
}: {
  goals: Goal[];
  toggleGoal: (g: Goal) => void;
  max: number;
  setMax: (n: number) => void;
  format: Format;
  setFormat: (f: Format) => void;
}) {
  return (
    <div className="filters">
      <fieldset className="mb-4">
        <legend className="mb-2">Shop by goal</legend>
        {GOALS.map((g) => (
          <Form.Check key={g.id} id={`goal-${g.id}`} type="checkbox" label={g.name} checked={goals.includes(g.id)} onChange={() => toggleGoal(g.id)} className="mb-2" />
        ))}
      </fieldset>
      <fieldset className="mb-4">
        <legend className="mb-2">Price</legend>
        <Form.Label htmlFor="max-price" className="small text-muted-2 d-flex justify-content-between w-100">
          <span>Up to</span>
          <span className="text-ink fw-semibold tabular">RM {max}</span>
        </Form.Label>
        <Form.Range id="max-price" min={10} max={MAX_PRICE} step={5} value={max} onChange={(e) => setMax(+e.target.value)} />
      </fieldset>
      <fieldset className="mb-4">
        <legend className="mb-2">Format</legend>
        {(['all', 'single', 'bundle'] as const).map((f) => (
          <Form.Check
            key={f}
            id={`fmt-${f}`}
            type="radio"
            name="format"
            label={f === 'all' ? 'Everything' : f === 'single' ? 'Single products' : 'Bundles'}
            checked={format === f}
            onChange={() => setFormat(f)}
            className="mb-2"
          />
        ))}
      </fieldset>
      <div className="promo-tile">
        <p className="mb-1 fw-semibold">Members save more</p>
        <p className="small text-muted-2 mb-3">Code PERLIS15 takes 15% off for Rewards members.</p>
        <Btn to="/membership" size="sm" variant="ghost">See Rewards</Btn>
      </div>
    </div>
  );
}

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const reduced = useReducedMotion();
  const cat = (params.get('cat') as CategoryId | null) ?? null;
  const q = params.get('q') ?? '';
  const [goals, setGoals] = useState<Goal[]>([]);
  const [max, setMax] = useState(MAX_PRICE);
  const [format, setFormat] = useState<Format>('all');
  const [sort, setSort] = useState<Sort>('featured');
  const [showFilters, setShowFilters] = useState(false);

  const setCat = (c: CategoryId | null) => {
    const next = new URLSearchParams(params);
    if (c) next.set('cat', c);
    else next.delete('cat');
    setParams(next, { replace: true });
  };
  const clearQuery = () => {
    const next = new URLSearchParams(params);
    next.delete('q');
    setParams(next, { replace: true });
  };
  const toggleGoal = (g: Goal) => setGoals((gs) => (gs.includes(g) ? gs.filter((x) => x !== g) : [...gs, g]));
  const clear = () => {
    setGoals([]);
    setMax(MAX_PRICE);
    setFormat('all');
    if (q) clearQuery();
  };

  const catalogue = useCatalogue(); // admin changes (archived, new products, prices)
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    let out = PRODUCTS.filter((p) => {
      if (cat && p.category !== cat) return false;
      if (t && !`${p.name} ${p.short} ${p.benefits.join(' ')}`.toLowerCase().includes(t)) return false;
      if (goals.length && !goals.some((g) => p.goals.includes(g))) return false;
      if (p.price > max) return false;
      if (format === 'single' && p.bundle) return false;
      if (format === 'bundle' && !p.bundle) return false;
      return true;
    });
    if (sort === 'price-asc') out = [...out].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') out = [...out].sort((a, b) => b.price - a.price);
    if (sort === 'rating') out = [...out].sort((a, b) => b.rating - a.rating);
    return out;
  }, [cat, q, goals, max, format, sort, catalogue]);

  const catName = cat ? CATEGORIES.find((c) => c.id === cat)?.name : null;
  const title = q ? `Results for “${q}”` : catName ?? 'Shop';
  const filterProps = { goals, toggleGoal, max, setMax, format, setFormat };

  // Active filters as removable chips above the grid.
  const chips: { key: string; label: string; remove: () => void }[] = [
    ...(q ? [{ key: 'q', label: `“${q}”`, remove: clearQuery }] : []),
    ...goals.map((g) => ({ key: g, label: GOALS.find((x) => x.id === g)!.name, remove: () => toggleGoal(g) })),
    ...(max < MAX_PRICE ? [{ key: 'max', label: `Up to RM ${max}`, remove: () => setMax(MAX_PRICE) }] : []),
    ...(format !== 'all' ? [{ key: 'fmt', label: format === 'single' ? 'Single products' : 'Bundles', remove: () => setFormat('all') }] : []),
  ];

  return (
    <>
      <PageHero crumbs={[{ label: 'Home', to: '/' }, { label: 'Shop' }]} title={<>{title} <span className="t-count">· {list.length} products</span></>} lead={cat ? CATEGORIES.find((c) => c.id === cat)?.blurb : undefined} />

      <section className="container-wide pb-5">
        <LayoutGroup>
          <div className="cat-pills d-flex gap-2 mb-3" role="tablist" aria-label="Categories">
            {[{ id: null, name: 'All products' }, ...CATEGORIES].map((c) => {
              const active = cat === c.id;
              const n = c.id ? PRODUCTS.filter((p) => p.category === c.id).length : PRODUCTS.length;
              return (
                <button key={c.id ?? 'all'} type="button" role="tab" aria-selected={active} className={`cat-pill ${active ? 'active' : ''}`} onClick={() => setCat(c.id as CategoryId | null)}>
                  {active && <motion.span layoutId="cat-pill-bg" className="cat-pill-bg" transition={reduced ? { duration: 0 } : { duration: 0.1, ease: 'easeOut' }} />}
                  <span className="position-relative">{c.name}<span className="cat-pill-count">{n}</span></span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
          <div className="active-filters" aria-live="polite">
            <span className="text-muted-2 small">Showing {list.length} of {PRODUCTS.length}</span>
            {chips.map((c) => (
              <button key={c.key} type="button" className="chip" onClick={c.remove} aria-label={`Remove filter: ${c.label}`}>
                {c.key === 'q' && <IconSearch />} {c.label} <IconClose />
              </button>
            ))}
            {chips.length > 0 && <button type="button" className="btn-link-plain small" onClick={clear}>Clear all</button>}
          </div>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm d-lg-none" onClick={() => setShowFilters(true)}>
              Filters{chips.length ? ` (${chips.length})` : ''}
            </button>
            <Form.Label htmlFor="sort" className="small text-muted-2 mb-0 d-none d-sm-block">Sort by</Form.Label>
            <Form.Select id="sort" size="sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ width: 180, borderRadius: '50rem' }}>
              <option value="featured">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="rating">Top rated</option>
            </Form.Select>
          </div>
        </div>

        <div className="row g-4">
          <aside className="col-lg-3 d-none d-lg-block" aria-label="Filters">
            <div className="panel position-sticky" style={{ top: 'calc(var(--header-h) + var(--announce-h) + 1rem)' }}>
              <Filters {...filterProps} />
            </div>
          </aside>
          <div className="col-lg-9">
            {/* Grid re-flow: 300 ms, opacity and position only. */}
            <motion.div layout={!reduced} transition={TWEEN} className="row g-3 g-lg-4" data-rv="group">
              <AnimatePresence mode="popLayout" initial={false}>
                {list.map((p) => (
                  <motion.div
                    key={p.slug}
                    layout={!reduced}
                    className="col-6 col-md-4 col-xxl-3"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={TWEEN}
                  >
                    <ProductCard p={p} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
            {list.length === 0 && (
              <div className="panel text-center py-5 mt-2">
                <h2 className="h3">No products match these filters</h2>
                <p className="text-muted-2">Try removing a goal or raising the price limit.</p>
                <div className="d-flex justify-content-center gap-2">
                  <Btn onClick={clear}>Clear filters</Btn>
                  {cat && <Btn variant="ghost" onClick={() => setParams({}, { replace: true })}>Show all products</Btn>}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <Offcanvas show={showFilters} onHide={() => setShowFilters(false)} placement="start">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title>Filters</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <Filters {...filterProps} />
          {chips.length > 0 && <button type="button" className="btn-link-plain small mt-3" onClick={clear}>Clear all filters</button>}
          <Btn className="w-100 mt-4" onClick={() => setShowFilters(false)}>
            Show {list.length} products
          </Btn>
        </Offcanvas.Body>
      </Offcanvas>
    </>
  );
}
