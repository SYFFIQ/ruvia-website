import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useInView, type PanInfo } from 'motion/react';
import Breadcrumb from 'react-bootstrap/Breadcrumb';
import Tabs from 'react-bootstrap/Tabs';
import Tab from 'react-bootstrap/Tab';
import Modal from 'react-bootstrap/Modal';
import Form from 'react-bootstrap/Form';
import { PRODUCTS, categoryName, formatRM, priceFor, productBySlug, type Product } from '../data/products';
import { shippingRates, stockLeft, useCatalogue } from '../data/catalogue';
import { recipesUsing } from '../data/recipes';
import { useCart, useUI } from '../state/store';
import { AddButton, Fade, ProductCard, Qty, STOCK_CLASS, Stars, bundleKinds, ratingBars, stockNote } from '../components/Commerce';
import { VisualFrame } from '../components/ProductVisual';
import { photosFor } from '../data/photos';
import { flightFor, landFlight } from '../components/SharedFlight';
import { GacHalf } from '../components/GacFruitArt';
import { PlateArt } from '../components/RecipeArt';
import { Btn } from '../components/Btn';
import { Reveal } from '../components/Reveal';
import { IconCheck, IconReturn, IconShield, IconStar, IconTruck } from '../components/Icons';
import { useCoarsePointer, useReducedMotion } from '../lib/env';
import NotFound from './NotFound';

/** Delivery cut-off. Updates once a minute, not every second. */
function useCutoff() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const cutoff = new Date(now);
  cutoff.setHours(15, 0, 0, 0);
  if (now > cutoff) cutoff.setDate(cutoff.getDate() + 1);
  const ms = cutoff.getTime() - now.getTime();
  const h = Math.floor(ms / 3.6e6);
  const m = Math.floor((ms % 3.6e6) / 6e4);
  const arrive = new Date(cutoff);
  arrive.setDate(arrive.getDate() + 2);
  return { text: h ? `${h} h ${m} min` : `${m} min`, arrive: arrive.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'short' }) };
}

/** Views after the product's photos (or its drawn pack, "Front"). */
const MORE_VIEWS = ['Label', 'Inside', 'In use'];

function LabelView({ p }: { p: Product }) {
  return (
    <div className="gallery-label">
      <div className="gl-card">
        <div className="gl-title">Ingredients</div>
        <p className="mb-2">{p.ingredients}</p>
        <p className="mb-0 text-muted-2">Size: {p.size} · Halal ingredients</p>
      </div>
    </div>
  );
}

/**
 * Four views with thumbnails (dots and swipe on phones): the product's photos (or its
 * drawn pack), then the label, the fruit inside and a dish. Image change is a 200 ms crossfade.
 */
function Gallery({ p }: { p: Product }) {
  const photos = photosFor(p.slug);
  const shots = photos.length ? photos.map((ph) => ph.label) : ['Front'];
  const views = [...shots, ...MORE_VIEWS].slice(0, 4);
  const [picked, setView] = useState(views[0]);
  const view = views.includes(picked) ? picked : views[0];
  const shot = shots.indexOf(view); // -1 for the label, inside and dish views
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const coarse = useCoarsePointer();
  const reduced = useReducedMotion();
  const recipe = recipesUsing(p.bundle?.[0] ?? p.slug)[0];
  const palette = recipe?.palette ?? (['#d9381e', '#f5e6d8', '#8db58f'] as [string, string, string]);
  const idx = views.indexOf(view);
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  };
  const pan = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 40 || Math.abs(info.offset.y) > Math.abs(info.offset.x)) return;
    setView(views[Math.max(0, Math.min(views.length - 1, idx + (info.offset.x < 0 ? 1 : -1)))]);
  };
  const zoomable = shot >= 0 && !coarse && !reduced;
  // A picture flying in from a product card lands here; the real one shows when it arrives.
  const main = useRef<HTMLDivElement>(null);
  const [waiting, setWaiting] = useState(() => flightFor(p.slug));
  useEffect(() => {
    if (!waiting) return;
    const raf = requestAnimationFrame(() => (main.current ? landFlight(p.slug, main.current, () => setWaiting(false)) : setWaiting(false)));
    const safety = window.setTimeout(() => setWaiting(false), 1200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(safety);
    };
  }, []);
  return (
    <div className="gallery">
      <motion.div
        ref={main}
        style={{ opacity: waiting ? 0 : 1 }}
        className="gallery-main"
        onPanEnd={pan}
        onPointerEnter={() => setZoom(true)}
        onPointerLeave={() => setZoom(false)}
        onPointerMove={zoomable ? move : undefined}
        role="img"
        aria-label={`${p.name}, ${view.toLowerCase()} view`}
      >
        <AnimatePresence initial={false}>
          <motion.div
            key={view}
            className="position-absolute top-0 start-0 w-100 h-100"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div className="h-100" style={{ transform: zoom && zoomable ? 'scale(1.8)' : 'none', transformOrigin: origin, transition: 'transform .25s ease-out' }}>
              {shot >= 0 && (
                <VisualFrame kind={p.visual} bundle={bundleKinds(p)} className="h-100" slug={p.slug} view={shot} title="" sizes="(min-width: 992px) 45vw, 100vw" priority={shot === 0} />
              )}
              {view === 'Label' && <LabelView p={p} />}
              {view === 'Inside' && <div className="visual-frame h-100"><GacHalf size={300} /></div>}
              {view === 'In use' && <PlateArt palette={palette} seed={4} label="" />}
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>
      <div className="gallery-thumbs d-none d-md-grid" role="tablist" aria-label="Product images">
        {views.map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} className={`gallery-thumb ${view === v ? 'active' : ''}`} onClick={() => setView(v)}>
            {shots.includes(v) && <VisualFrame kind={p.visual} bundle={bundleKinds(p)} slug={p.slug} view={shots.indexOf(v)} title="" sizes="140px" />}
            {v === 'Label' && <VisualFrame kind={p.visual} bundle={bundleKinds(p)} className="closeup" slug={p.slug} zoom title="" sizes="140px" />}
            {v === 'Inside' && <div className="visual-frame"><GacHalf size={70} /></div>}
            {v === 'In use' && <PlateArt palette={palette} seed={4} label="" />}
            <span className="thumb-label">{v}</span>
          </button>
        ))}
      </div>
      <div className="gallery-dots d-md-none" role="tablist" aria-label="Product images">
        {views.map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} aria-label={`${v} view`} onClick={() => setView(v)} />
        ))}
      </div>
      {photos[0]?.note && <p className="gallery-note">{photos[0].note}</p>}
    </div>
  );
}

function ReviewSummary({ reviews, rating }: { reviews: number; rating: number }) {
  const bars = ratingBars(reviews, rating);
  return (
    <div className="panel">
      <div className="d-flex align-items-baseline gap-2">
        <span className="price" style={{ fontSize: '2rem' }}>{rating.toFixed(1)}</span>
        <span className="text-muted-2">out of 5</span>
      </div>
      <p className="small text-muted-2 mb-3">Based on {reviews} reviews</p>
      {bars.map((n, i) => (
        <div key={i} className="d-flex align-items-center gap-3 mb-2 small">
          <span style={{ width: 48 }}>{5 - i} star</span>
          <div className="flex-grow-1 rating-track"><i style={{ width: `${(n / reviews) * 100}%` }} /></div>
          <span className="tabular text-muted-2" style={{ width: 32, textAlign: 'right' }}>{n}</span>
        </div>
      ))}
    </div>
  );
}

export default function ProductPage() {
  const { slug = '' } = useParams();
  const p = productBySlug(slug);
  const cart = useCart();
  const { toast } = useUI();
  const nav = useNavigate();
  const reduced = useReducedMotion();
  const [pack, setPack] = useState(p?.packs?.[0]?.id);
  const [qty, setQty] = useState(1);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [stars, setStars] = useState(5);
  const [withPair, setWithPair] = useState(true);
  const buyRef = useRef<HTMLDivElement>(null);
  const buyInView = useInView(buyRef);
  const cutoff = useCutoff();

  // Room at the bottom of the page for the sticky bar on phones.
  useEffect(() => {
    document.body.classList.add('has-sticky-buy');
    return () => document.body.classList.remove('has-sticky-buy');
  }, []);

  useEffect(() => {
    setPack(p?.packs?.[0]?.id);
    setQty(1);
    setWithPair(true);
  }, [slug, p]);

  const catalogue = useCatalogue();
  const related = useMemo(() => (p ? PRODUCTS.filter((x) => x.slug !== p.slug && x.goals.some((g) => p.goals.includes(g))).slice(0, 4) : []), [p, catalogue]);
  if (!p) return <NotFound />;

  const unit = priceFor(p, pack);
  const freeOver = shippingRates().freeOver;
  const note = stockNote(p.slug);
  const left = stockLeft(p.slug);
  const soldOut = note?.tone === 'out';
  const pair = productBySlug(p.pairsWith[0]);
  const recipes = recipesUsing(p.bundle?.[0] ?? p.slug);
  const pairTotal = unit + (withPair && pair ? pair.price : 0);
  const detailFirst = p.category === 'supplements' || p.category === 'skincare';

  return (
    <>
      <section className="page-top container-wide">
        <Breadcrumb className="mb-3">
          <Breadcrumb.Item linkAs={Link as never} linkProps={{ to: '/' }}>Home</Breadcrumb.Item>
          <Breadcrumb.Item linkAs={Link as never} linkProps={{ to: '/shop' }}>Shop</Breadcrumb.Item>
          <Breadcrumb.Item linkAs={Link as never} linkProps={{ to: `/shop?cat=${p.category}` }}>{categoryName(p.category)}</Breadcrumb.Item>
          <Breadcrumb.Item active>{p.name}</Breadcrumb.Item>
        </Breadcrumb>

        <div className="row g-4 g-xl-5">
          <div className="col-lg-6">
            <Gallery p={p} />
          </div>
          <div className="col-lg-6 col-xl-5 offset-xl-1">
            <span className="eyebrow">{categoryName(p.category)}</span>
            <h1 className="t-product mt-1 mb-2">{p.name}</h1>
            {p.reviews > 0 && (
              <a href="#reviews" className="text-decoration-none" onClick={(e) => { e.preventDefault(); document.getElementById('reviews')?.scrollIntoView(); }}>
                <Stars rating={p.rating} reviews={p.reviews} />
              </a>
            )}
            <div className="d-flex align-items-baseline flex-wrap gap-2 my-3">
              <Fade value={unit} className="price price-lg">{formatRM(unit)}</Fade>
              {p.compareAt && <span className="strike">{formatRM(p.compareAt)}</span>}
              {pack && p.packs && <span className="small text-muted-2">for {p.packs.find((k) => k.id === pack)?.label.toLowerCase()}</span>}
            </div>
            {note && <p className={`small fw-semibold mb-3 ${STOCK_CLASS[note.tone]}`}>{note.text}</p>}

            {p.packs && (
              <fieldset className="mb-3">
                <legend className="h6 mb-2">{p.slug === 'gac-plant-based-latte' ? 'Milk' : 'Pack size'}</legend>
                <div className="d-grid gap-2" style={{ gridTemplateColumns: '1fr 1fr' }} role="radiogroup">
                  {p.packs.map((k) => (
                    <button key={k.id} type="button" role="radio" className={`option-tile ${pack === k.id ? 'active' : ''}`} aria-checked={pack === k.id} onClick={() => setPack(k.id)}>
                      <span className="tick" />
                      <span>
                        <span className="d-block fw-semibold">{k.label}</span>
                        <span className="small text-muted-2">{formatRM(k.price)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {p.bundle && (
              <div className="mb-3">
                <h2 className="h6 mb-2">In this bundle</h2>
                <ul className="list-unstyled mb-0">
                  {p.bundle.map((s) => {
                    const b = productBySlug(s)!;
                    return (
                      <li key={s} className="d-flex align-items-center gap-2 mb-1">
                        <IconCheck width={16} className="text-success-ink" />
                        <Link to={`/product/${s}`}>{b.name}</Link>
                        <span className="small text-muted-2 ms-auto">{formatRM(b.price)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div ref={buyRef} className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <Qty value={qty} onChange={setQty} max={left === null ? 99 : Math.max(1, left)} />
              <AddButton slug={p.slug} pack={pack} qty={qty} className="add-btn-lg" />
              <Btn
                variant="ghost"
                size="lg"
                disabled={soldOut}
                onClick={() => {
                  if (cart.add(p.slug, { pack, qty, silent: true })) nav('/checkout');
                }}
              >
                Buy now
              </Btn>
            </div>
            <ul className="trust-lines mb-3">
              <li><IconTruck /> Order in the next {cutoff.text} for delivery by {cutoff.arrive}. Free over RM {freeOver}.</li>
              <li><IconShield /> Halal ingredients from JAKIM-recognised suppliers</li>
              <li><IconReturn /> 14-day returns on unopened items</li>
            </ul>
            <p className="mb-2">{p.description[0]}</p>
            <p className="small text-muted-2 mb-0">Members earn {Math.floor(unit * qty)} points on this. Every pack has a batch code you can <Link to="/farm-to-bottle#trace">trace to the farm</Link>.</p>
          </div>
        </div>
      </section>

      <section className="section-sm container-wide">
        <Tabs defaultActiveKey={detailFirst ? 'ingredients' : 'description'} variant="underline" className="mb-4" id="product-tabs" key={p.slug}>
          <Tab eventKey="description" title="Description">
            <div className="measure">{p.description.map((d, i) => <p key={i}>{d}</p>)}</div>
          </Tab>
          {p.benefits.length > 0 && <Tab eventKey="benefits" title="Benefits">
            <ul className="list-unstyled measure">
              {p.benefits.map((b) => (
                <li key={b} className="d-flex gap-2 mb-2"><IconCheck width={20} className="text-success-ink flex-shrink-0" /> {b}</li>
              ))}
            </ul>
            {p.category === 'supplements' && (
              <p className="note-warning measure mb-0">
                <strong>Health note.</strong> Not intended to diagnose, treat, cure or prevent any disease. Speak to a healthcare professional first if you are pregnant or taking medication.
              </p>
            )}
          </Tab>}
          {p.howToUse && <Tab eventKey="use" title="How to use">
            <p className="measure">{p.howToUse}</p>
          </Tab>}
          <Tab eventKey="ingredients" title="Ingredients">
            <p className="measure">{p.ingredients}</p>
            <p className="small text-muted-2">Size: {p.size}. Halal ingredients from JAKIM-recognised suppliers.</p>
          </Tab>
          <Tab eventKey="batch" title="Batch & traceability">
            <p className="measure">Every pack carries a batch code beside the expiry date. Enter it on our Farm-to-Bottle page to see the harvest date, farm plot, processing date and the results of its quality and Halal checks.</p>
            <Btn to="/farm-to-bottle#trace" variant="ghost">Trace a batch</Btn>
          </Tab>
        </Tabs>
      </section>

      {pair && (
        <section className="section-sm container-wide pt-0">
          <div className="panel">
            <h2 className="h3 mb-3">Pairs well with</h2>
            <div className="row g-4 align-items-center">
              <div className="col-lg-7 fbt-row">
                <div className="fbt-item"><VisualFrame kind={p.visual} bundle={bundleKinds(p)} title="" slug={p.slug} sizes="150px" /><span>{p.name}</span></div>
                <span className="fbt-plus" aria-hidden>+</span>
                <div className="fbt-item">
                  <VisualFrame kind={pair.visual} bundle={bundleKinds(pair)} title="" slug={pair.slug} sizes="150px" />
                  <Form.Check id="fbt-pair" type="checkbox" checked={withPair} onChange={() => setWithPair((v) => !v)} label={<>{pair.name} <span className="text-muted-2 fw-normal">{formatRM(pair.price)}</span></>} />
                </div>
              </div>
              <div className="col-lg-5">
                <p className="text-muted-2 mb-1">Total for {withPair ? 'both' : 'one'}</p>
                <Fade value={pairTotal} className="price price-lg mb-2">{formatRM(pairTotal)}</Fade>
                {withPair && pairTotal >= freeOver && <p className="small text-success-ink fw-semibold">Together they qualify for free delivery.</p>}
                <div>
                  <Btn
                    onClick={(e) => {
                      if (!cart.add(p.slug, { pack, from: e.currentTarget, silent: !withPair })) return;
                      const both = withPair && cart.add(pair.slug, {});
                      toast(both ? `Added ${p.name} and ${pair.name}` : `Added ${p.name}`);
                    }}
                  >
                    Add {withPair ? 'both' : 'one'} to cart
                  </Btn>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {p.reviews > 0 && <section id="reviews" className="section-sm container-wide pt-0">
        <div className="section-head">
          <h2>Ratings & reviews</h2>
          <Btn variant="ghost" onClick={() => setReviewOpen(true)}>Write a review</Btn>
        </div>
        <div className="row g-4">
          <div className="col-lg-4">
            <ReviewSummary reviews={p.reviews} rating={p.rating} />
          </div>
          <div className="col-lg-8">
            {[
              { t: 'Part of my morning now', b: `I have tried a few antioxidant products and ${p.name} is the one I actually stick with.`, w: 'Petaling Jaya' },
              { t: 'Good quality, fast delivery', b: 'Arrived in two days, well packed. The batch code worked on the Farm-to-Bottle page, which I liked.', w: 'Ipoh' },
              { t: 'Would buy again', b: 'Mild taste, nothing artificial. I bought the bundle the second time to save a bit.', w: 'Kuching' },
            ].map((r) => (
              <article key={r.t} className="review-row">
                <div className="d-flex align-items-center gap-2 mb-1">
                  <span className="stars-row" role="img" aria-label="5 out of 5 stars">{Array.from({ length: 5 }).map((_, k) => <IconStar key={k} width={14} />)}</span>
                  <strong>{r.t}</strong>
                </div>
                <p className="mb-1">{r.b}</p>
                <p className="small text-muted-2 mb-0">Sample review, {r.w}</p>
              </article>
            ))}
            <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
              <Btn variant="ghost" size="sm" onClick={() => toast('Only three sample reviews are shown for now.', 'info')}>See all {p.reviews} reviews</Btn>
              <span className="small text-muted-2">Sample reviews, shown until real ones come in.</span>
            </div>
          </div>
        </div>
      </section>}

      {recipes.length > 0 && (
        <section className="section-sm container-wide pt-0">
          <h2 className="mb-3">Used in recipes</h2>
          <div className="row g-3">
            {recipes.map((r, i) => (
              <div key={r.slug} className="col-md-6 col-lg-4">
                <Link to={`/recipes/${r.slug}`} className="mini-recipe">
                  <div className="mini-recipe-img"><PlateArt palette={r.palette} seed={i + 7} label={r.name} /></div>
                  <span>
                    <span className="d-block fw-semibold">{r.name}</span>
                    <span className="small text-muted-2">{r.minutes} min · Serves {r.serves} · {r.difficulty}</span>
                  </span>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section-sm container-wide pt-0">
        <h2 className="mb-3">You may also like</h2>
        <Reveal className="row g-3 g-lg-4">
          {related.map((r) => (
            <div key={r.slug} className="col-6 col-lg-3">
              <ProductCard p={r} />
            </div>
          ))}
        </Reveal>
      </section>

      {/* Sticky add-to-cart bar on phones and tablets once the main button is out of view. */}
      <AnimatePresence>
        {!buyInView && (
          <motion.div
            className="sticky-buy d-lg-none"
            initial={reduced ? { opacity: 0 } : { y: '100%' }}
            animate={reduced ? { opacity: 1 } : { y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: '100%' }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <div style={{ width: 44 }}><VisualFrame kind={p.visual} bundle={bundleKinds(p)} title="" slug={p.slug} sizes="56px" /></div>
            <div className="me-auto">
              <div className="fw-semibold small">{p.name}</div>
              <Fade value={unit} className="price">{formatRM(unit)}</Fade>
            </div>
            <AddButton slug={p.slug} pack={pack} qty={qty} className="add-btn-lg" />
          </motion.div>
        )}
      </AnimatePresence>

      <Modal show={reviewOpen} onHide={() => setReviewOpen(false)} centered>
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            setReviewOpen(false);
            toast('Thanks. Your review will appear after a quick check.');
          }}
        >
          <Modal.Header closeButton>
            <Modal.Title as="h2" className="h4 mb-0">Review {p.name}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <fieldset className="mb-3">
              <legend className="h6">Your rating</legend>
              <div className="d-flex gap-1 star-input">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={n <= stars ? 'on' : ''} onClick={() => setStars(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n <= stars}>
                    <IconStar width={28} />
                  </button>
                ))}
              </div>
            </fieldset>
            <Form.Group className="mb-3" controlId="rv-title">
              <Form.Label>Title</Form.Label>
              <Form.Control required placeholder="Sum it up in a few words" />
            </Form.Group>
            <Form.Group controlId="rv-body">
              <Form.Label>Review</Form.Label>
              <Form.Control as="textarea" rows={4} required placeholder="How did you use it? What did you notice?" />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Btn variant="ghost" onClick={() => setReviewOpen(false)}>Cancel</Btn>
            <Btn type="submit">Submit review</Btn>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}
