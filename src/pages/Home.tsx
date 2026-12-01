import { lazy, Suspense, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'motion/react';
import Form from 'react-bootstrap/Form';
import { CATEGORIES, PRODUCTS, formatRM, productBySlug, type Goal, type Product, type VisualKind } from '../data/products';
import { RECIPES } from '../data/recipes';
import { AddButton, Price, ProductCard, Stars, bundleKinds, fromPrice } from '../components/Commerce';
import { Btn } from '../components/Btn';
import { Reveal } from '../components/Reveal';
import { CountUp } from '../components/CountUp';
import { VisualFrame } from '../components/ProductVisual';
import { GacHalf } from '../components/GacFruitArt';
import { PlateArt } from '../components/RecipeArt';
import { NutrientPlayground } from '../components/NutrientPlayground';
import { Marquee, ParallaxMedia, PinnedTrack, SplitText } from '../components/Motion';
import { IconCheck, IconClock, IconGrab, IconLeaf, IconShield, IconStar, IconUsers } from '../components/Icons';
import { useCoarsePointer, useMedia, useReducedMotion } from '../lib/env';
import { useCatalogue } from '../data/catalogue';
import { CATEGORY_PHOTO } from '../data/photos';

const HeroField = lazy(() => import('../three/HeroField'));

// ── 1. Hero: the one showpiece. Headline, buttons and a product with its price show at once. ──
function Hero() {
  const section = useRef<HTMLElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [gravity, setGravity] = useState(false);
  const [dragged, setDragged] = useState(false);
  const reduced = useReducedMotion();
  const mobile = useMedia('(max-width: 767px)');
  const coarse = useCoarsePointer();
  const shot = productBySlug('pure-rtd-shots')!;
  // As the hero scrolls away, its text sinks a little and fades (the fruit keeps its own physics).
  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] });
  const sink = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const fade = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  return (
    <section ref={section} className="hero" data-bs-theme="dark" aria-labelledby="hero-title" data-cursor="Drag">
      <Suspense
        fallback={
          <div className="hero-canvas d-grid" style={{ placeItems: mobile ? 'start center' : 'center end', padding: mobile ? '18vh 0 0' : '0 8vw 0 0' }}>
            <GacHalf size={mobile ? 200 : 320} />
          </div>
        }
      >
        <HeroField source={section} avoid={text} gravity={gravity} mobile={mobile} reduced={reduced} onInteract={() => setDragged(true)} />
      </Suspense>
      <div className="hero-vignette" />

      <motion.div className="hero-content container-wide d-flex flex-column" style={reduced ? { minHeight: 'inherit' } : { minHeight: 'inherit', y: sink, opacity: fade }}>
        <div className="mt-auto row align-items-end g-4">
          <div className="col-lg-7" ref={text} data-rv="group">
            <h1 id="hero-title" className="t-hero mb-3" data-rv="off">
              <SplitText lines={['Grown in Perlis.', 'Made to glow.']} />
            </h1>
            <p className="t-statement text-muted-2 mb-3 mb-sm-4">
              Drinks, supplements, skincare and cooking essentials made from Gac, the spiky red fruit with up to 70 times the lycopene of a tomato. We grow it in Chuping, Perlis.
            </p>
            <div className="d-flex flex-wrap gap-2 mb-3 mb-sm-4">
              <Btn to="/shop" size="lg">Shop bestsellers</Btn>
              <Btn to="/gac-fruit-101" size="lg" variant="ghost">What is Gac?</Btn>
            </div>
            <ul className="list-unstyled d-none d-sm-flex flex-wrap gap-3 small text-muted-2 mb-0">
              <li className="d-flex align-items-center gap-1"><IconShield width={16} /> Halal ingredients</li>
              <li className="d-flex align-items-center gap-1"><IconLeaf width={16} /> myGAP-certified farm</li>
              <li className="d-flex align-items-center gap-1"><IconCheck width={16} /> No artificial preservatives</li>
            </ul>
          </div>
          <div className="col-lg-5 d-flex flex-column align-items-lg-end gap-3" data-rv="group">
            <div className="d-flex flex-wrap align-items-center justify-content-lg-end gap-3 pe-auto">
              {!dragged && (
                <p className="hero-hint">
                  <IconGrab width={18} />
                  {coarse ? 'Drag the fruit to fling it.' : 'Drag the fruit. Click empty space for a shockwave.'}
                </p>
              )}
              <button type="button" className="gravity-switch" aria-pressed={gravity} onClick={() => setGravity((g) => !g)}>
                Gravity {gravity ? 'on' : 'off'}
                <span className="switch-track"><i /></span>
              </button>
            </div>
            <div className="hero-card pe-auto">
              <div style={{ width: 64 }}>
                <VisualFrame kind="shot" title={shot.name} slug={shot.slug} sizes="80px" />
              </div>
              <div className="flex-grow-1">
                <div className="small text-muted-2">Bestseller</div>
                <Link to="/product/pure-rtd-shots" className="fw-semibold text-decoration-none d-block">{shot.name}</Link>
                <div className="d-flex align-items-center gap-2">
                  <span className="price">{formatRM(shot.price)}</span>
                  <Stars rating={shot.rating} />
                </div>
              </div>
              <AddButton slug={shot.slug} compact />
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

// ── 1b. A line of facts under the hero (all from the product data and page copy) ──
const FACTS = [
  'Grown in Chuping, Perlis',
  'Up to 70× the lycopene of tomato',
  'myGAP-certified farm',
  'Up to 10× the beta-carotene of carrot',
  'Halal ingredients',
  'Up to 97% of nutrients kept',
  'No artificial preservatives',
  'Free delivery over RM 80',
];

// ── 2. Bestsellers ──
function Bestsellers() {
  const picks = ['pure-rtd-shots', 'antioxidant-gummies', 'revitalizing-anti-aging-serum', 'gac-fruit-paste'].map((s) => productBySlug(s)!);
  return (
    <section className="section" aria-labelledby="best-title">
      <div className="container-wide">
        <div className="section-head">
          <h2 id="best-title"><SplitText text="Bestsellers" /></h2>
          <Link to="/shop" className="fw-semibold">Shop all {PRODUCTS.length} products</Link>
        </div>
        <Reveal className="row g-3 g-lg-4">
          {picks.map((p) => (
            <div key={p.slug} className="col-6 col-md-3">
              <ProductCard p={p} />
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

// ── 3. Shop by category: a plain five-tile grid ──
function Categories() {
  const count = (id: string) => PRODUCTS.filter((p) => p.category === id).length;
  const kindsFor = (v: VisualKind | 'bundle'): { kind: VisualKind; bundle?: VisualKind[] } =>
    v === 'bundle' ? { kind: 'serum', bundle: ['juice', 'serum', 'paste'] } : { kind: v };
  return (
    <section className="section band band-apricot" aria-labelledby="cat-title">
      <div className="container-wide">
        <h2 id="cat-title" className="mb-4"><SplitText text="Shop by category" /></h2>
        <div className="cat-grid">
          {CATEGORIES.map((c) => {
            const k = kindsFor(c.visual);
            return (
              <Link key={c.id} to={`/shop?cat=${c.id}`} className="cat-tile" data-cursor="Shop">
                <VisualFrame kind={k.kind} bundle={k.bundle} title="" slug={CATEGORY_PHOTO[c.id]} sizes="(min-width: 992px) 20vw, 33vw" />
                <span className="cat-name">{c.name}</span>
                <span className="cat-count">{count(c.id)} {c.id === 'bundles' ? 'bundles' : 'products'}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── 4. Find your routine: three taps, three products ──
type Format = 'drink' | 'gummy' | 'skin' | 'kitchen';
const GOAL_OPTS: { id: Goal; label: string }[] = [
  { id: 'skin', label: 'Skin' },
  { id: 'energy', label: 'Energy & immunity' },
  { id: 'eyes', label: 'Eyes' },
  { id: 'cooking', label: 'Cooking' },
];
const FORMAT_OPTS: { id: Format; label: string; kinds: VisualKind[] }[] = [
  { id: 'drink', label: 'Drink', kinds: ['juice', 'latte', 'shot', 'powder'] },
  { id: 'gummy', label: 'Gummy', kinds: ['gummies'] },
  { id: 'skin', label: 'Skincare', kinds: ['serum', 'cream', 'sunscreen', 'scrub'] },
  { id: 'kitchen', label: 'Sauce or paste', kinds: ['paste', 'chili', 'ketchup'] },
];
const BUDGET_OPTS = [
  { id: 30, label: 'Under RM 30' },
  { id: 60, label: 'Under RM 60' },
  { id: 999, label: 'Any budget' },
];

function Choice<T extends string | number>({ n, legend, options, value, onChange }: { n: number; legend: string; options: { id: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <fieldset className="quiz-q">
      <legend><span className="quiz-num">{n}</span>{legend}</legend>
      <div className="d-flex flex-wrap gap-2" role="radiogroup" aria-label={legend}>
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={value === o.id} className="chip" onClick={() => onChange(o.id)}>
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function FindRoutine() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [format, setFormat] = useState<Format | null>(null);
  const [budget, setBudget] = useState<number | null>(null);

  const catalogue = useCatalogue();
  const results = useMemo(() => {
    const kinds = FORMAT_OPTS.find((f) => f.id === format)?.kinds;
    const fits = (p: Product) => (!goal || p.goals.includes(goal)) && (!kinds || kinds.includes(p.visual)) && (!budget || fromPrice(p).value <= budget);
    const score = (p: Product) => (goal && p.goals.includes(goal) ? 3 : 0) + (kinds?.includes(p.visual) ? 2 : 0) + (!budget || fromPrice(p).value <= budget ? 1 : 0) + p.rating / 10;
    return PRODUCTS.filter((p) => !p.bundle)
      .sort((a, b) => score(b) - score(a))
      .slice(0, 3)
      .map((p) => ({ p, fit: !!(goal || format || budget) && fits(p) }));
  }, [goal, format, budget, catalogue]);

  return (
    <section className="section band band-orange" aria-labelledby="quiz-title">
      <div className="container-wide">
        <div className="panel">
          <div className="row g-4 g-lg-5">
            <div className="col-md-6">
              <h2 id="quiz-title" className="mb-2"><SplitText text="Find your routine" /></h2>
              <p className="text-muted-2 mb-4">Three taps. We’ll pick three products that fit.</p>
              <Choice n={1} legend="What do you want help with?" options={GOAL_OPTS} value={goal} onChange={setGoal} />
              <Choice n={2} legend="How do you like to take it?" options={FORMAT_OPTS} value={format} onChange={setFormat} />
              <Choice n={3} legend="Your budget per item" options={BUDGET_OPTS} value={budget} onChange={setBudget} />
              {(goal || format || budget) && (
                <button type="button" className="btn-link-plain small" onClick={() => { setGoal(null); setFormat(null); setBudget(null); }}>Start again</button>
              )}
            </div>
            <div className="col-md-6">
              <h3 className="h5 mb-3" aria-live="polite">{goal || format || budget ? 'Picked for you' : 'Popular to start with'}</h3>
              <ul className="list-unstyled d-grid gap-2 mb-0">
                {results.map(({ p, fit }) => {
                  const price = fromPrice(p);
                  return (
                    <li key={p.slug} className="quiz-pick">
                      <div style={{ width: 72 }} className="flex-shrink-0"><VisualFrame kind={p.visual} title={p.name} slug={p.slug} sizes="80px" /></div>
                      <div className="flex-grow-1">
                        {fit && <span className="badge-fit mb-1 d-inline-block">Fits you</span>}
                        <Link to={`/product/${p.slug}`} className="d-block fw-semibold">{p.name}</Link>
                        <span className="small text-muted-2">{p.short}</span>
                      </div>
                      <Price value={price.value} from={price.from} />
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 5. Bundles: the saving in RM ──
function Bundles() {
  const bundles = PRODUCTS.filter((p) => p.category === 'bundles');
  return (
    <section className="section pt-0" aria-labelledby="bundle-title">
      <div className="container-wide">
        <div className="section-head">
          <h2 id="bundle-title"><SplitText text="Bundles that cost less together" /></h2>
          <Link to="/shop?cat=bundles" className="fw-semibold">See all bundles</Link>
        </div>
        <div className="row g-3 g-lg-4">
          {bundles.map((b) => (
            <div key={b.slug} className="col-md-4">
              <article className="bundle-card" data-cursor="View">
                <VisualFrame kind={b.visual} bundle={bundleKinds(b)} title={b.name} slug={b.slug} sizes="(min-width: 768px) 33vw, 100vw" />
                <div className="p-2 pt-3 p-lg-3">
                  <div className="d-flex justify-content-between align-items-start gap-3">
                    <h3 className="h5 mb-1">
                      <Link to={`/product/${b.slug}`} className="stretched-link">{b.name}</Link>
                    </h3>
                    <span className="badge-save">Save {formatRM((b.compareAt ?? b.price) - b.price)}</span>
                  </div>
                  <p className="text-muted-2 small mb-2">{b.short}</p>
                  <Price value={b.price} compareAt={b.compareAt} />
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── 6. Take the label apart ──
function Label() {
  return (
    <section className="section band band-dark" data-bs-theme="dark" aria-labelledby="label-title">
      <div className="container-wide">
        <div className="row g-4 align-items-start">
          <div className="col-md-5 col-lg-4">
            <h2 id="label-title" className="mb-3"><SplitText text="Take the label apart" /></h2>
            <p className="text-muted-2">
              Six facts sit behind every Ruvia pack. Read them on the label, or press <strong className="text-ink">Take it apart</strong> to pull the pieces off and move them around.
            </p>
            <Link to="/gac-fruit-101#nutrients" className="fw-semibold">How the nutrients compare</Link>
          </div>
          <div className="col-md-7 col-lg-8">
            <NutrientPlayground />
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 7. Trace your batch ──
function TraceTeaser() {
  const [code, setCode] = useState('');
  const nav = useNavigate();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    nav(`/farm-to-bottle?batch=${encodeURIComponent(code.trim() || 'RV-2611')}#trace`);
  };
  return (
    <section className="section pt-0" aria-labelledby="trace-title">
      <div className="container-wide">
        <div className="panel trace-teaser">
          <div className="row g-4 align-items-center">
            <div className="col-lg-6">
              <h2 id="trace-title" className="h3 mb-2">Trace your batch</h2>
              <p className="text-muted-2 mb-0 measure-sm">
                The code beside the expiry date tells you when your Gac was harvested at Superfruits Valley, and when it passed its quality and Halal checks.
              </p>
            </div>
            <div className="col-lg-6">
              <Form onSubmit={submit} className="d-flex flex-column flex-sm-row gap-2">
                <Form.Label htmlFor="home-batch" className="visually-hidden">Batch code</Form.Label>
                <Form.Control id="home-batch" size="lg" placeholder="Batch code, e.g. RV-2611" value={code} onChange={(e) => setCode(e.target.value)} />
                <Btn type="submit" size="lg">Trace</Btn>
              </Form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── 8. Cook with Gac: on desktop the section pins and all recipes slide past; on phones, a swipe row ──
function CookWithGac() {
  return (
    <section className="section pt-0 cook-section" aria-labelledby="cook-title">
      <div className="container-wide">
        <PinnedTrack
          label="Recipes"
          head={
            <div className="section-head">
              <h2 id="cook-title"><SplitText text="Cook with Gac" /></h2>
              <Link to="/recipes" className="fw-semibold">All {RECIPES.length} recipes</Link>
            </div>
          }
        >
          {RECIPES.map((r, i) => (
            <div key={r.slug} className="htrack-item" role="listitem">
              <Link to={`/recipes/${r.slug}`} className="recipe-tile" data-cursor="Cook">
                <div className="recipe-img"><ParallaxMedia><PlateArt palette={r.palette} seed={i + 2} label={r.name} /></ParallaxMedia></div>
                <span className="htrack-num tabular" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
                <h3 className="h5 mt-2 mb-1">{r.name}</h3>
                <span className="small text-muted-2 d-flex flex-wrap gap-3">
                  <span className="d-inline-flex align-items-center gap-1"><IconClock width={16} /> {r.minutes} min</span>
                  <span className="d-inline-flex align-items-center gap-1"><IconUsers width={16} /> Serves {r.serves}</span>
                  <span>{r.difficulty}</span>
                </span>
              </Link>
            </div>
          ))}
        </PinnedTrack>
      </div>
    </section>
  );
}

// ── 9. Reviews: three, with product names, marked as samples ──
const REVIEWS = [
  { q: 'I keep a PURE shot in my bag for the 3pm slump. Tastes like passion fruit with an earthy finish, not medicine.', who: 'Shah Alam', p: 'pure-rtd-shots' },
  { q: 'Two months of the Glow Serum, morning and night, and my skin looks brighter. It sinks in fast in our heat.', who: 'Johor Bahru', p: 'revitalizing-anti-aging-serum' },
  { q: 'Made Xôi Gấc for Hari Raya open house with the paste. No scraping fruit, same red colour my grandmother got.', who: 'Kangar', p: 'gac-fruit-paste' },
];

function Reviews() {
  return (
    <section className="section pt-0" aria-labelledby="rev-title">
      <div className="container-wide">
        <div className="section-head">
          <h2 id="rev-title"><CountUp to={4.8} decimals={1} /> out of 5 from <CountUp to={1800} />+ reviews</h2>
          <p className="small text-muted-2 mb-0">Sample reviews, shown until real ones come in.</p>
        </div>
        <div className="row g-3 g-lg-4">
          {REVIEWS.map((r) => {
            const p = productBySlug(r.p)!;
            return (
              <div key={r.p} className="col-md-4">
                <figure className="review panel h-100 mb-0">
                  <div className="stars-row mb-3" role="img" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, k) => <IconStar key={k} width={16} />)}
                  </div>
                  <blockquote className="mb-3">{r.q}</blockquote>
                  <figcaption className="small text-muted-2">
                    Sample review, {r.who} · <Link to={`/product/${p.slug}`} className="text-ink">{p.name}</Link>
                  </figcaption>
                </figure>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ── 10. Rewards: one fixed red block ──
function RewardsCTA() {
  return (
    <section className="section pt-0" aria-labelledby="rewards-title">
      <div className="container-wide">
        <div className="rewards-cta">
          <div className="row g-4 align-items-end">
            <div className="col-lg-7">
              <h2 id="rewards-title"><SplitText text="A point for every ringgit" /></h2>
              <p className="mt-3 mb-0 measure">Join Ruvia Rewards for free. Swap points for vouchers, unlock member-only promotions and get an entry into the monthly lucky draw.</p>
            </div>
            <div className="col-lg-5 d-flex flex-wrap gap-2 justify-content-lg-end">
              <Btn to="/login" size="lg" variant="light">Join free</Btn>
              <Btn to="/membership" size="lg" variant="ghost">How rewards work</Btn>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <Marquee label="Why Ruvia" items={FACTS} />
      <Bestsellers />
      <Categories />
      <FindRoutine />
      <Bundles />
      <Label />
      <TraceTeaser />
      <CookWithGac />
      <Reviews />
      <RewardsCTA />
    </>
  );
}
