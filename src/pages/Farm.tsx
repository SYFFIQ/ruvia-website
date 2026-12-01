import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import Breadcrumb from 'react-bootstrap/Breadcrumb';
import { PRODUCTS } from '../data/products';
import { Btn } from '../components/Btn';
import { IconCheck, IconQr } from '../components/Icons';
import { ParallaxMedia, PinnedTrack, ScrollText, SplitText } from '../components/Motion';
import { useReducedMotion } from '../lib/env';

/** Aerial illustration of trellised Gac vines at Superfruits Valley. Still: no cursor light. */
function FarmArt() {
  const fruits = useMemo(() => {
    const out: { x: number; y: number; r: number }[] = [];
    for (let row = 0; row < 9; row++) {
      for (let k = 0; k < 14; k++) {
        const seed = Math.sin(row * 91 + k * 37) * 1000;
        const j = seed - Math.floor(seed);
        if (j < 0.45) continue;
        out.push({ x: 20 + k * 38 + row * 14 + j * 10, y: 40 + row * 46 + (j - 0.5) * 10, r: 4 + j * 4 });
      }
    }
    return out;
  }, []);
  return (
    <svg viewBox="0 0 560 440" className="farm-art" role="img" aria-label="Illustrated aerial view of Gac vines on trellises at Superfruits Valley">
      <rect width="560" height="440" fill="#dfe6d3" />
      {Array.from({ length: 9 }).map((_, row) => (
        <g key={row}>
          <path d={`M-20 ${46 + row * 46} L600 ${30 + row * 46}`} stroke="#4f7a46" strokeWidth="26" strokeLinecap="round" />
          <path d={`M-20 ${46 + row * 46} L600 ${30 + row * 46}`} stroke="#86a877" strokeWidth="2" strokeDasharray="2 10" />
        </g>
      ))}
      {fruits.map((f, i) => <circle key={i} cx={f.x} cy={f.y} r={f.r} fill="#ff8b3d" />)}
      <rect x="12" y="406" width="270" height="24" rx="12" fill="#ffffff" />
      <text x="24" y="422" fill="#1c1715" fontFamily="Onest, sans-serif" fontSize="12">Superfruits Valley, Chuping (illustration)</text>
    </svg>
  );
}

const STEPS = [
  { t: 'Morning harvest', b: 'Gac is picked at peak ripeness in the morning at Superfruits Valley.' },
  { t: 'Aril separation', b: 'The red aril is removed from the seeds. Seeds are kept for our scrub.' },
  { t: 'Cold processing', b: 'Low-temperature extraction, cold-pressing or freeze-drying keeps up to 97% of nutrients.' },
  { t: 'Halal-compliant production', b: 'Made with ingredients from JAKIM-recognised suppliers, then quality-checked.' },
  { t: 'Bottled & coded', b: 'Each pack gets a batch code so you can trace it back to the farm.' },
];

/** The page's scroll moment: on desktop the section pins and the five steps slide past. Phones: a swipe row. */
function Journey() {
  return (
    <section className="section container-wide pt-0" aria-labelledby="journey-title">
      <PinnedTrack label="Harvest-to-bottle steps" head={<h2 id="journey-title" className="mb-4"><SplitText text="The harvest-to-bottle journey" /></h2>}>
        {STEPS.map((s, i) => (
          <div key={s.t} className="htrack-item" role="listitem">
            <article className="rv-card journey-step">
              <span className="journey-big tabular" aria-hidden>{String(i + 1).padStart(2, '0')}</span>
              <span className="visually-hidden">Step {i + 1}: </span>
              <h3 className="h5 mb-2">{s.t}</h3>
              <p className="text-muted-2 mb-0">{s.b}</p>
            </article>
          </div>
        ))}
      </PinnedTrack>
    </section>
  );
}

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** The page's real feature: enter a batch code, see where and when it was made. */
function TraceForm() {
  const [params] = useSearchParams();
  const reduced = useReducedMotion();
  const [code, setCode] = useState(params.get('batch') ?? '');
  const [result, setResult] = useState<string | null>(params.get('batch')?.toUpperCase() ?? null);
  const [invalid, setInvalid] = useState(false);
  const [scan, setScan] = useState(false);

  useEffect(() => {
    const b = params.get('batch');
    if (b) {
      setCode(b);
      setResult(b.toUpperCase());
    }
  }, [params]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 3) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setResult(code.trim().toUpperCase());
  };

  const info = useMemo(() => {
    if (!result) return null;
    const h = hash(result);
    const products = PRODUCTS.filter((p) => !p.bundle);
    const product = products[h % products.length];
    const harvest = new Date(2026, 8 + (h % 2), 1 + (h % 27));
    const processed = new Date(harvest);
    processed.setDate(processed.getDate() + 1 + (h % 3));
    const fmt = (d: Date) => d.toLocaleDateString('en-MY', { day: 'numeric', month: 'long', year: 'numeric' });
    return [
      ['Product', product.name],
      ['Harvested', `${fmt(harvest)}, morning pick`],
      ['Farm plot', `Superfruits Valley, block ${String.fromCharCode(65 + (h % 6))}${1 + (h % 9)}, Chuping`],
      ['Processed', `${fmt(processed)}, cold-processed at under 40°C`],
      ['Quality check', 'Passed: carotenoid level and microbial test'],
      ['Halal check', 'Passed: all ingredients from JAKIM-recognised suppliers'],
    ];
  }, [result]);

  return (
    <section id="trace" className="section-sm container-wide pt-0" aria-labelledby="trace-title">
      <div className="panel">
        <div className="row g-4 g-lg-5">
          <div className="col-lg-6">
            <h2 id="trace-title" className="mb-2"><SplitText text="Trace your batch" /></h2>
            <p className="text-muted-2">Find the batch code printed beside the expiry date, or scan the QR code on the label.</p>
            <Form noValidate onSubmit={submit} className="mt-3">
              <Form.Label htmlFor="batch">Batch code</Form.Label>
              <div className="d-flex flex-column flex-sm-row gap-2">
                <Form.Control id="batch" size="lg" placeholder="e.g. RV-2611" value={code} onChange={(e) => setCode(e.target.value)} isInvalid={invalid} aria-describedby="batch-help" />
                <Btn type="submit" size="lg">Trace</Btn>
                <Btn variant="ghost" size="lg" onClick={() => setScan(true)}>
                  <IconQr width={20} /> Scan QR
                </Btn>
              </div>
              {invalid && <div className="invalid-feedback d-block">Enter the code from your label, like RV-2611.</div>}
              <Form.Text id="batch-help" className="text-muted-2">Batch tracing is a preview: any code shows a sample result.</Form.Text>
            </Form>
          </div>
          <div className="col-lg-6">
            <div className="trace-result" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {info ? (
                  <motion.div key={result} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <p className="small text-muted-2 mb-2">Batch <strong className="text-ink">{result}</strong></p>
                    <ol className="list-unstyled trace-timeline mb-0">
                      {info.map(([k, v]) => (
                        <li key={k}>
                          <span className="tl-dot"><IconCheck width={14} /></span>
                          <span>
                            <span className="d-block small text-muted-2">{k}</span>
                            <span className="fw-semibold">{v}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </motion.div>
                ) : (
                  <motion.p key="empty" className="text-muted-2 mb-0" initial={false} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    Your batch details will appear here: product, harvest date, farm plot, processing date, and quality and Halal checks.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      <Modal show={scan} onHide={() => setScan(false)} centered onEntered={() => window.setTimeout(() => { setCode('RV-2611'); setResult('RV-2611'); setScan(false); }, 1500)}>
        <Modal.Header closeButton>
          <Modal.Title as="h2" className="h4 mb-0">Scan the QR code</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="scanner">
            <IconQr width={90} className="text-muted-2" />
          </div>
          <p className="small text-muted-2 mt-3 mb-0">Point your camera at the QR code on the label. (Preview: a sample code fills in automatically.)</p>
        </Modal.Body>
      </Modal>
    </section>
  );
}

export default function Farm() {
  return (
    <>
      <header className="page-hero">
        <div className="container-wide">
          <Breadcrumb className="mb-3">
            <Breadcrumb.Item linkAs={Link as never} linkProps={{ to: '/' }}>Home</Breadcrumb.Item>
            <Breadcrumb.Item active>Farm-to-Bottle</Breadcrumb.Item>
          </Breadcrumb>
          <div className="row g-4 align-items-center">
            <div className="col-lg-6">
              <span className="eyebrow d-block mb-2">Traceability</span>
              <h1><SplitText text="From a Perlis farm to your door" /></h1>
              <p className="lead mt-3 mb-0">See where your Gac was grown, when it was harvested and how it was made, down to your product’s batch.</p>
            </div>
            <div className="col-lg-5 offset-lg-1 d-none d-lg-block">
              <div className="farm-frame"><ParallaxMedia><FarmArt /></ParallaxMedia></div>
            </div>
          </div>
        </div>
      </header>

      <TraceForm />

      <section className="section container-wide" aria-labelledby="farm-title">
        <div className="row g-4 g-lg-5">
          <div className="col-lg-6">
            <h2 id="farm-title" className="mb-3"><SplitText text="Our farm: Superfruits Valley" /></h2>
            <ScrollText className="t-statement" text="Our Gac comes from Superfruits Valley, run by Fig Direct Sdn. Bhd. on a 25-hectare estate in Chuping, Perlis." />
            <p className="text-muted-2">The farm uses smart-farming and sustainable practices to grow Gac, passion fruit and figs. It holds myGAP (Malaysian Good Agricultural Practices) certification from the Ministry of Agriculture and Food Security.</p>
          </div>
          <div className="col-lg-5 offset-lg-1">
            <dl className="row g-3 mb-0">
              {[
                ['Estate size', '25 ha'],
                ['Location', 'Chuping, Perlis'],
                ['Certification', 'myGAP'],
                ['Growing since', '2016'],
              ].map(([k, v]) => (
                <div key={k} className="col-6">
                  <div className="rv-card h-100">
                    <dt className="small text-muted-2 fw-normal">{k}</dt>
                    <dd className="h4 mt-1 mb-0">{v}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="farm-frame mt-4 d-lg-none"><FarmArt /></div>
      </section>

      <Journey />
    </>
  );
}
