import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { RECIPES, RECIPE_TYPES, type RecipeType } from '../data/recipes';
import { formatRM, productBySlug } from '../data/products';
import { useCart } from '../state/store';
import { PageHero, bundleKinds } from '../components/Commerce';
import { PlateArt } from '../components/RecipeArt';
import { VisualFrame } from '../components/ProductVisual';
import { Btn } from '../components/Btn';
import { ParallaxMedia } from '../components/Motion';
import { IconClock, IconStar, IconUsers } from '../components/Icons';
import { useReducedMotion } from '../lib/env';

export default function Recipes() {
  const [type, setType] = useState<RecipeType | 'all'>('all');
  const { add } = useCart();
  const reduced = useReducedMotion();
  const list = RECIPES.filter((r) => type === 'all' || r.type === type || (type === 'mains' && r.typeLabel.includes('mains')));
  const trio = productBySlug('kitchen-trio')!;

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Recipes' }]}
        title="Cook with Gac"
        lead="Everyday dishes made brighter with Ruvia cooking essentials. Every recipe has a Shop the Recipe button that puts its ingredients in your cart."
      />

      <section className="container-wide pb-5">
        <LayoutGroup>
          <div className="cat-pills d-flex gap-2 mb-4" role="tablist" aria-label="Recipe types">
            {RECIPE_TYPES.map((t) => {
              const active = type === t.id;
              return (
                <button key={t.id} type="button" role="tab" aria-selected={active} className={`cat-pill ${active ? 'active' : ''}`} onClick={() => setType(t.id)}>
                  {active && <motion.span layoutId="recipe-pill" className="cat-pill-bg" transition={reduced ? { duration: 0 } : { duration: 0.1, ease: 'easeOut' }} />}
                  <span className="position-relative">{t.name}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        <motion.div layout={!reduced} transition={{ duration: 0.3, ease: 'easeOut' }} className="row g-4">
          <AnimatePresence mode="popLayout">
            {list.map((r, i) => {
              const main = productBySlug(r.uses)!;
              return (
                <motion.article
                  key={r.slug}
                  layout={!reduced}
                  className="col-md-6 col-xl-4 recipe-card"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                >
                  <Link to={`/recipes/${r.slug}`} className="d-block" aria-label={r.name} data-cursor="Cook">
                    <div className="recipe-img"><ParallaxMedia><PlateArt palette={r.palette} seed={i + 2} label={r.name} /></ParallaxMedia></div>
                  </Link>
                  <div className="mt-3">
                    <span className="eyebrow">{r.typeLabel}</span>
                    <h2 className="h4 mt-1 mb-2">
                      <Link to={`/recipes/${r.slug}`} className="text-ink text-decoration-none">{r.name}</Link>
                    </h2>
                    <div className="d-flex flex-wrap gap-3 small text-muted-2 mb-3">
                      <span className="d-inline-flex align-items-center gap-1"><IconClock width={16} /> {r.minutes} min</span>
                      <span className="d-inline-flex align-items-center gap-1"><IconUsers width={16} /> Serves {r.serves}</span>
                      <span>{r.difficulty}</span>
                      <span className="d-inline-flex align-items-center gap-1"><IconStar width={14} className="text-ink" /> {r.rating}</span>
                    </div>
                    <div className="uses-row">
                      <div style={{ width: 44 }}><VisualFrame kind={main.visual} title={main.name} slug={main.slug} sizes="80px" /></div>
                      <span className="small flex-grow-1">Uses <Link to={`/product/${main.slug}`}>{main.name}</Link></span>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={(e) => {
                          r.ingredients.filter((x) => x.product && !x.optional).forEach((x, k) => add(x.product!, { from: k === 0 ? e.currentTarget : null }));
                        }}
                      >
                        Shop the recipe
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </section>

      <section className="section-sm container-wide">
        <div className="panel">
            <div className="row g-4 align-items-center">
              <div className="col-md-3"><VisualFrame kind={trio.visual} bundle={bundleKinds(trio)} title={trio.name} slug={trio.slug} /></div>
              <div className="col-md-6">
                <h2 className="h4">Cook every recipe: get the Kitchen Trio</h2>
                <p className="text-muted-2 mb-0">Gac Fruit Paste, Antioxidant Chili Sauce and Lycopene-Rich Ketchup. Save {formatRM(trio.compareAt! - trio.price)} versus buying separately.</p>
              </div>
              <div className="col-md-3 text-md-end">
                <Btn onClick={(e) => add(trio.slug, { from: e.currentTarget })}>Add bundle · {formatRM(trio.price)}</Btn>
              </div>
            </div>
        </div>
      </section>
    </>
  );
}
