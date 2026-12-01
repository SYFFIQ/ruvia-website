import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Breadcrumb from 'react-bootstrap/Breadcrumb';
import ProgressBar from 'react-bootstrap/ProgressBar';
import { RECIPES, recipeBySlug } from '../data/recipes';
import { formatRM, productBySlug } from '../data/products';
import { useCart } from '../state/store';
import { PlateArt } from '../components/RecipeArt';
import { VisualFrame } from '../components/ProductVisual';
import { Btn } from '../components/Btn';
import { ParallaxMedia, SplitText } from '../components/Motion';
import { useReducedMotion } from '../lib/env';
import { IconCheck, IconClock, IconStar, IconUsers } from '../components/Icons';
import NotFound from './NotFound';

export default function RecipePage() {
  const { slug = '' } = useParams();
  const r = recipeBySlug(slug);
  const { add } = useCart();
  const reduced = useReducedMotion();
  const [done, setDone] = useState<number[]>([]);
  const shopItems = useMemo(() => (r ? r.ingredients.filter((i) => i.product) : []), [r]);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    setPicked(shopItems.filter((i) => !i.optional).map((i) => i.product!));
    setDone([]);
  }, [shopItems]);
  if (!r) return <NotFound />;

  const total = picked.reduce((n, s) => n + (productBySlug(s)?.price ?? 0), 0);
  const more = RECIPES.filter((x) => x.slug !== r.slug).slice(0, 3);
  const toggleStep = (i: number) => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]));

  return (
    <>
      <section className="page-top container-wide">
        <Breadcrumb className="mb-3">
          <Breadcrumb.Item linkAs={Link as never} linkProps={{ to: '/' }}>Home</Breadcrumb.Item>
          <Breadcrumb.Item linkAs={Link as never} linkProps={{ to: '/recipes' }}>Recipes</Breadcrumb.Item>
          <Breadcrumb.Item active>{r.name.split(' (')[0]}</Breadcrumb.Item>
        </Breadcrumb>
        <div className="row g-4 align-items-end mb-4">
          <div className="col-lg-8">
            <span className="eyebrow">{r.typeLabel}</span>
            <h1 className="mt-1"><SplitText text={r.name} /></h1>
            <p className="lead mt-3 mb-0">{r.intro}</p>
          </div>
          <div className="col-lg-4">
            <ul className="list-unstyled d-flex flex-wrap gap-2 justify-content-lg-end mb-0">
              <li className="chip"><IconClock /> Prep {r.prep}</li>
              <li className="chip"><IconClock /> Cook {r.minutes} min</li>
              <li className="chip"><IconUsers /> Serves {r.serves}</li>
              <li className="chip">{r.difficulty}</li>
              <li className="chip"><IconStar /> {r.rating}</li>
            </ul>
          </div>
        </div>
        <div className="recipe-hero">
          <ParallaxMedia><PlateArt palette={r.palette} seed={11} label={`${r.name}, plated`} /></ParallaxMedia>
        </div>
      </section>

      <section className="section-sm container-wide">
        <div className="row g-5">
          <div className="col-lg-7 col-xl-8">
            <h2 className="h3 mb-3">Ingredients</h2>
            <ul className="list-unstyled ingredient-list mb-5">
              {r.ingredients.map((i) => (
                <li key={i.name}>
                  <span>
                    {i.product ? <Link to={`/product/${i.product}`}>{i.name}</Link> : i.name}
                    {i.product && <span className="gg-tag ms-2">Ruvia</span>}
                    {i.optional && <span className="small text-muted-2 ms-2">optional</span>}
                  </span>
                  <span className="text-muted-2">{i.qty}</span>
                </li>
              ))}
            </ul>

            <div className="d-flex justify-content-between align-items-end mb-3">
              <h2 className="h3 mb-0">Method</h2>
              <span className="small text-muted-2" aria-live="polite">{done.length} of {r.steps.length} done</span>
            </div>
            <ProgressBar now={(done.length / r.steps.length) * 100} className="mb-4" aria-label="Recipe progress" />
            <ol className="list-unstyled method">
              {r.steps.map((s, i) => {
                const on = done.includes(i);
                return (
                  <li key={i}>
                    <button type="button" className={`step ${on ? 'is-done' : ''}`} aria-pressed={on} onClick={() => toggleStep(i)}>
                      <span className="step-num">
                        <AnimatePresence mode="wait" initial={false}>
                          {on ? (
                            <motion.span key="c" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }}><IconCheck width={16} /></motion.span>
                          ) : (
                            <motion.span key="n" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }}>{i + 1}</motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                      <span className="step-text">{s}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="small text-muted-2">Tap a step to tick it off while you cook.</p>

            <div className="panel tip mt-4">
              <h2 className="h5">Nutrition tip</h2>
              <p className="mb-0 text-muted-2">{r.tip}</p>
            </div>
          </div>

          <aside className="col-lg-5 col-xl-4" aria-label="Shop the Recipe">
            <div className="shop-recipe position-sticky" style={{ top: 'calc(var(--header-h) + var(--announce-h) + 1rem)' }}>
              <h2 className="h3">Shop the Recipe</h2>
              <p className="small text-muted-2">Untick anything you already have at home.</p>
              <ul className="list-unstyled d-grid gap-2 mb-3">
                {shopItems.map((i) => {
                  const p = productBySlug(i.product!)!;
                  const on = picked.includes(p.slug);
                  return (
                    <li key={p.slug}>
                      <label className={`sr-item ${on ? 'active' : ''}`}>
                        <input type="checkbox" className="form-check-input" checked={on} onChange={() => setPicked((x) => (on ? x.filter((s) => s !== p.slug) : [...x, p.slug]))} />
                        <div style={{ width: 52 }}><VisualFrame kind={p.visual} title={p.name} slug={p.slug} sizes="80px" /></div>
                        <span className="flex-grow-1">
                          <span className="d-block fw-semibold small">{p.name}</span>
                          <span className="small text-muted-2">{i.optional ? 'Optional, for a deeper colour' : 'Needed for this recipe'}</span>
                        </span>
                        <span className="small fw-semibold">{formatRM(p.price)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <Btn
                size="lg"
                className="w-100"
                disabled={!picked.length}
                onClick={(e) => picked.forEach((s, k) => add(s, { from: k === 0 ? e.currentTarget : null }))}
              >
                {picked.length ? `Add ${picked.length} item${picked.length > 1 ? 's' : ''} · ${formatRM(total)}` : 'Pick at least one item'}
              </Btn>
              <p className="small text-muted-2 mt-3 mb-2">Pantry items (rice, coconut milk, sugar, salt, oil) aren’t sold by Ruvia.</p>
              <Link to="/product/kitchen-trio" className="small">Cook more Gac dishes? Save with the Kitchen Trio</Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="section-sm container-wide">
        <h2 className="mb-3"><SplitText text="More recipes" /></h2>
        <div className="row g-3">
          {more.map((m, i) => (
            <div key={m.slug} className="col-md-4">
              <Link to={`/recipes/${m.slug}`} className="mini-recipe">
                <div className="mini-recipe-img"><PlateArt palette={m.palette} seed={i + 5} label={m.name} /></div>
                <span>
                  <span className="d-block fw-semibold">{m.name}</span>
                  <span className="small text-muted-2">{m.minutes} min · Serves {m.serves} · {m.difficulty}</span>
                </span>
              </Link>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
