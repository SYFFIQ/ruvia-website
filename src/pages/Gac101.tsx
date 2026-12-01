import { useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { PageHero, ProductCard } from '../components/Commerce';
import { GacAril, GacDefs, GacRindRing, GacSeeds, GacWhole } from '../components/GacFruitArt';
import { Btn } from '../components/Btn';
import { Reveal } from '../components/Reveal';
import { CountUp } from '../components/CountUp';
import { Parallax, ScrollText, SplitText } from '../components/Motion';
import { IconArrow, IconBolt, IconDrop, IconEye, IconPan, IconSpark, IconSun } from '../components/Icons';
import { productBySlug } from '../data/products';
import { useMedia, useReducedMotion } from '../lib/env';

const SECTIONS = [
  ['what', 'What is Gac?'],
  ['apart', 'Take one apart'],
  ['nutrients', 'Nutrients'],
  ['benefits', 'Health benefits'],
  ['use', 'Ways to use it'],
] as const;

const PARTS = [
  { t: 'Rind', b: 'Spiky skin that turns from green to deep orange-red as it ripens.' },
  { t: 'Aril', b: 'The soft red layer around each seed. This is where the lycopene and beta-carotene are.' },
  { t: 'Seeds', b: 'Flat, dark and ridged. We grind the shells into our microplastic-free scrub.' },
];

/** Seeds placed around the aril; each moves outward as the section scrolls. */
function ScatterSeeds({ p }: { p: MotionValue<number> }) {
  const seeds = Array.from({ length: 17 }, (_, i) => {
    const ring = i < 6 ? 0 : 1;
    const n = ring ? 11 : 6;
    const k = ring ? i - 6 : i;
    return { a: (k / n) * Math.PI * 2 + ring * 0.3, d: ring ? 52 : 26, i };
  });
  return <g>{seeds.map((s) => <Seed key={s.i} p={p} a={s.a} d={s.d} i={s.i} />)}</g>;
}
function Seed({ p, a, d, i }: { p: MotionValue<number>; a: number; d: number; i: number }) {
  const reach = 60 + (i % 5) * 14;
  const x = useTransform(p, [0.35, 0.8], [Math.cos(a) * d, Math.cos(a) * (d + reach)]);
  const y = useTransform(p, [0.35, 0.8], [Math.sin(a) * d, Math.sin(a) * (d + reach)]);
  const r = useTransform(p, [0.35, 0.8], [(a * 180) / Math.PI + 90, (a * 180) / Math.PI + 90 + (i % 2 ? 90 : -90)]);
  return (
    <motion.g style={{ x, y, rotate: r }}>
      <ellipse rx="7.5" ry="11" fill="#1c0e0b" />
      <path d="M-6 0c3-2 9-2 12 0M-5 -5c3-1.5 7-1.5 10 0M-5 5c3 1.5 7 1.5 10 0" stroke="#4a2b24" strokeWidth="1" fill="none" />
    </motion.g>
  );
}

/** The page's one scroll moment: about 1.5 screens on desktop. */
function ExplodedScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const rindScale = useTransform(p, [0, 0.35], [1, 1.28]);
  const rindOpacity = useTransform(p, [0.05, 0.35], [1, 0.4]);
  const arilScale = useTransform(p, [0.1, 0.55], [1, 0.84]);
  const c = [useTransform(p, [0.05, 0.2], [0.35, 1]), useTransform(p, [0.3, 0.45], [0.35, 1]), useTransform(p, [0.55, 0.7], [0.35, 1])];
  return (
    <section ref={ref} id="apart" className="exploded" aria-label="Inside a Gac fruit" data-rv="off">
      <div className="exploded-sticky">
        <div className="container-wide">
          <div className="row align-items-center g-4">
            <div className="col-lg-6 order-lg-2 d-flex justify-content-center">
              <svg viewBox="-200 -200 400 400" className="exploded-svg" role="img" aria-label="A Gac fruit taken apart: rind, red aril and seeds">
                <GacDefs id={id} />
                <motion.g style={{ scale: rindScale, opacity: rindOpacity }}>
                  <GacRindRing id={id} />
                </motion.g>
                <motion.g style={{ scale: arilScale }}>
                  <GacAril id={id} />
                </motion.g>
                <ScatterSeeds p={p} />
              </svg>
            </div>
            <div className="col-lg-5 order-lg-1">
              <h2 className="mb-3"><SplitText text="Take one apart" /></h2>
              <ol className="list-unstyled exploded-list">
                {PARTS.map((part, i) => (
                  <motion.li key={part.t} style={{ opacity: c[i] }}>
                    <span className="tabular text-muted-2 me-2">{i + 1}</span>
                    <strong>{part.t}.</strong> {part.b}
                  </motion.li>
                ))}
              </ol>
              <p className="small text-muted-2 mb-0">Keep scrolling to separate the layers.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Phones and reduced motion: the three parts side by side, with labels. No scroll link. */
function PartsStill() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const art = [
    <svg key="r" viewBox="-105 -105 210 210" role="img" aria-label="Rind"><GacDefs id={id} /><GacRindRing id={id} /></svg>,
    <svg key="a" viewBox="-105 -105 210 210" role="img" aria-label="Aril"><GacDefs id={id} /><GacAril id={id} /></svg>,
    <svg key="s" viewBox="-105 -105 210 210" role="img" aria-label="Seeds"><GacSeeds /></svg>,
  ];
  return (
    <section id="apart" className="section container-wide pt-0" aria-labelledby="apart-title">
      <h2 id="apart-title" className="mb-3"><SplitText text="Take one apart" /></h2>
      <ol className="list-unstyled parts-row mb-0">
        {PARTS.map((part, i) => (
          <li key={part.t} className="part-card">
            {art[i]}
            <h3 className="h6 mt-2 mb-1">{i + 1}. {part.t}</h3>
            <p className="small text-muted-2 mb-0">{part.b}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function CompareBar({ label, base, times }: { label: string; base: string; times: number }) {
  return (
    <div className="compare rv-card h-100">
      <h3 className="h6 mb-3">{label}</h3>
      <div className="compare-row">
        <span>{base}</span>
        <div className="compare-track"><i style={{ width: `${100 / times}%` }} className="base" /></div>
        <span className="tabular">1×</span>
      </div>
      <div className="compare-row mb-0">
        <span>Gac aril</span>
        <div className="compare-track"><i style={{ width: '100%' }} /></div>
        <span className="tabular fw-semibold"><CountUp to={times} />×</span>
      </div>
    </div>
  );
}

const BENEFITS = [
  { icon: IconEye, t: 'Eye health', b: 'Beta-carotene helps maintain healthy eyes and supports them through long days of screen time.', try: 'Antioxidant Gummies, Gac & Passion Fruit Blend', to: '/shop?cat=supplements' },
  { icon: IconSun, t: 'Skin & anti-aging', b: 'Lycopene helps neutralise free radicals from UV exposure and supports skin elasticity, inside and out.', try: 'Glow Serum, Radiance Moisturiser, SPF 50 Sunscreen', to: '/shop?cat=skincare' },
  { icon: IconBolt, t: 'Immunity & energy', b: 'Antioxidants plus Vitamin C and E support your immune system and help with everyday tiredness.', try: 'PURE RTD Shots, Plant-Based Latte', to: '/product/pure-rtd-shots' },
];

const USES = [
  { icon: IconDrop, t: 'Drink it', b: 'PURE RTD Shots, Gac & Passion Fruit Blend, Plant-Based Latte', to: '/shop?cat=food-beverage' },
  { icon: IconSpark, t: 'Mix it', b: 'Stir Gac Nano Powder into smoothies, water or batter', to: '/product/gac-nano-powder' },
  { icon: IconPan, t: 'Cook with it', b: 'Fruit Paste, Chili Sauce and Ketchup, with a recipe for each', to: '/recipes' },
  { icon: IconSun, t: 'Apply it', b: 'Glow Serum, Radiance Moisturiser, SPF 50 Sunscreen, Exfoliating Scrub', to: '/shop?cat=skincare' },
];

export default function Gac101() {
  const reduced = useReducedMotion();
  const small = useMedia('(max-width: 991px)');
  const aril = ['pure-rtd-shots', 'revitalizing-anti-aging-serum', 'gac-fruit-paste'].map((s) => productBySlug(s)!);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Gac Fruit 101' }]}
        title="Gac Fruit 101"
        lead="Everything you need to know about Southeast Asia’s red superfruit, in a five-minute read."
        aside={
          <motion.div className="d-none d-lg-flex justify-content-end" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <Parallax offset={50}><GacWhole size={180} /></Parallax>
          </motion.div>
        }
      />

      <nav className="toc" aria-label="On this page">
        <div className="container-wide d-flex gap-2 overflow-auto py-2">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="chip" onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView(); }}>
              {label}
            </a>
          ))}
        </div>
      </nav>

      <section id="what" className="section container-wide">
        <div className="row g-4 g-lg-5">
          <div className="col-lg-6">
            <h2 className="mb-3"><SplitText text="What is Gac fruit?" /></h2>
            <ScrollText
              className="t-statement"
              text="Gac (_Momordica cochinchinensis_) is a nutrient-rich tropical fruit grown across Southeast Asia, including here in Malaysia. Most of its goodness sits in the red aril, the soft layer around each seed."
            />
            <p className="text-muted-2">Our Gac is grown by Superfruits Valley on a 25-hectare estate in Chuping, Perlis, and picked at peak ripeness. It is round and covered in soft spines, deep orange-red when ripe, and mild and slightly earthy in taste, so it blends easily with passion fruit, oat milk and savoury dishes.</p>
          </div>
          <div className="col-lg-5 offset-lg-1">
            <dl className="facts panel mb-0">
              <div><dt>Scientific name</dt><dd><em>Momordica cochinchinensis</em></dd></div>
              <div><dt>Grown in</dt><dd>Chuping, Perlis, Malaysia</dd></div>
              <div><dt>Part we use</dt><dd>Aril (pulp), and seeds for scrub</dd></div>
              <div><dt>Known for</dt><dd>Lycopene, beta-carotene, Vitamin E</dd></div>
              <div><dt>Taste</dt><dd>Mild and slightly earthy</dd></div>
              <div><dt>Season</dt><dd>Fruits once a year; we freeze-dry to keep it year-round</dd></div>
            </dl>
          </div>
        </div>
      </section>

      {reduced || small ? <PartsStill /> : <ExplodedScroll />}

      <section id="nutrients" className="section container-wide">
        <div className="row g-4 mb-3">
          <div className="col-lg-6"><h2 className="mb-0"><SplitText text="Nutrients and processing" /></h2></div>
          <div className="col-lg-6">
            <p className="text-muted-2 mb-0">Gac is one of the richest natural sources of carotenoids. Low-temperature processing and freeze-drying keep up to 97% of its natural nutrients.</p>
          </div>
        </div>
        <div className="row g-3">
          <div className="col-md-6"><CompareBar label="Lycopene, gram for gram" base="Tomato" times={70} /></div>
          <div className="col-md-6"><CompareBar label="Beta-carotene, gram for gram" base="Carrot" times={10} /></div>
        </div>
        <ol className="list-unstyled row g-3 mt-1 mb-0">
          {[
            ['Morning harvest', 'Picked at peak ripeness at Superfruits Valley.'],
            ['Aril separated', 'The red aril is removed from the seeds.'],
            ['Cold-processed', 'Low-temperature extraction, cold-pressing or freeze-drying.'],
            ['No additives', 'No artificial preservatives, colours or chemical additives.'],
          ].map(([t, b], i) => (
            <li key={t} className="col-sm-6 col-lg-3">
              <div className="rv-card h-100">
                <span className="small text-muted-2 tabular">Step {i + 1}</span>
                <h3 className="h6 mt-1 mb-1">{t}</h3>
                <p className="small text-muted-2 mb-0">{b}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link to="/farm-to-bottle" className="d-inline-flex align-items-center gap-2 mt-3 fw-semibold">See the full Farm-to-Bottle journey <IconArrow width={18} /></Link>
      </section>

      <section id="benefits" className="section container-wide pt-0">
        <h2 className="mb-4"><SplitText text="Health benefits" /></h2>
        <div className="row g-3">
          {BENEFITS.map((b) => (
            <div key={b.t} className="col-md-4">
              <div className="panel h-100">
                <span className="benefit-icon"><b.icon /></span>
                <h3 className="h5 mt-3">{b.t}</h3>
                <p className="text-muted-2">{b.b}</p>
                <p className="small mb-2">Try: {b.try}</p>
                <Link to={b.to} className="small fw-semibold">Shop for {b.t.toLowerCase()}</Link>
              </div>
            </div>
          ))}
        </div>
        <p className="note-warning mt-3 mb-0">
          <strong>Health disclaimer.</strong> This information is for general education only. Ruvia products are not intended to diagnose, treat, cure or prevent any disease. Speak to a healthcare professional if you are pregnant, taking medication or have a medical condition.
        </p>
      </section>

      <section id="use" className="section container-wide pt-0">
        <h2 className="mb-4"><SplitText text="Ways to use Gac" /></h2>
        <div className="row g-3">
          {USES.map((u) => (
            <div key={u.t} className="col-sm-6 col-lg-3">
              <Link to={u.to} className="use-tile">
                <u.icon />
                <span className="h5 d-block mt-2 mb-1">{u.t}</span>
                <span className="small text-muted-2">{u.b}</span>
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="section container-wide pt-0" aria-labelledby="aril-title">
        <div className="section-head">
          <h2 id="aril-title"><SplitText text="Shop products made from the aril" /></h2>
          <Btn to="/shop" variant="ghost">Shop all products</Btn>
        </div>
        <Reveal className="row g-3 g-lg-4">
          {aril.map((p) => (
            <div key={p.slug} className="col-6 col-lg-4">
              <ProductCard p={p} />
            </div>
          ))}
        </Reveal>
      </section>
    </>
  );
}
