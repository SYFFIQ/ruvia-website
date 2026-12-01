import { useState, type FocusEvent, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Form from 'react-bootstrap/Form';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';
import Modal from 'react-bootstrap/Modal';
import Spinner from 'react-bootstrap/Spinner';
import { formatRM } from '../data/products';
import { paymentProvider } from '../data/catalogue';
import { useCart, useUI, type CheckoutStart, type PayMethod } from '../state/store';
import { bundleKinds, Fade } from '../components/Commerce';
import { VisualFrame } from '../components/ProductVisual';
import { Btn } from '../components/Btn';
import { SummaryRows } from './Cart';
import { IconCheck, IconLock } from '../components/Icons';
import { api, problem } from '../lib/api';

const STATES = ['Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Penang', 'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu'];
const BANKS = ['Maybank2u', 'CIMB Clicks', 'Public Bank', 'RHB Now', 'Bank Islam', 'Hong Leong Connect'];
const METHODS: [PayMethod, string, string][] = [
  ['fpx', 'FPX online banking', 'Approve the payment in your bank’s app or website.'],
  ['card', 'Credit or debit card', 'Visa and Mastercard.'],
  ['grabpay', 'GrabPay', 'Pay from your GrabPay wallet.'],
];
const METHOD_NAME: Record<PayMethod, string> = { fpx: 'FPX', card: 'card', grabpay: 'GrabPay' };

// One message per field, used inline and in the summary at the top.
const MESSAGES: Record<string, string> = {
  'co-email': 'Enter an email like name@email.com.',
  'co-phone': 'Enter a Malaysian mobile number, like 0123456789.',
  'co-name': 'Enter the name for delivery.',
  'co-postcode': 'Postcodes have 5 digits.',
  'co-address': 'Enter a street address.',
  'co-city': 'Enter a city.',
  'co-state': 'Choose a state.',
};
const LABELS: Record<string, string> = {
  'co-email': 'Email', 'co-phone': 'Mobile number', 'co-name': 'Full name', 'co-postcode': 'Postcode', 'co-address': 'Address', 'co-city': 'City', 'co-state': 'State',
};

type Field = HTMLInputElement | HTMLSelectElement;
type Sandbox = { number: string; token: string; total: number; method: PayMethod };

export default function Checkout() {
  const c = useCart();
  const { user, toast } = useUI();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [delivery, setDelivery] = useState<'standard' | 'express'>('standard');
  const [pay, setPay] = useState<PayMethod>('fpx');
  const [processing, setProcessing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(params.get('payment') === 'cancelled' ? 'Payment cancelled. Nothing was charged and your cart is still here.' : null);
  const [sandbox, setSandbox] = useState<Sandbox | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<string[]>([]);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [f, setF] = useState({ email: user?.email ?? '', phone: '', name: user?.name ?? '', postcode: '', address: '', city: '', state: '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const stripe = paymentProvider() === 'stripe';

  const shipFee = delivery === 'express' ? c.expressFee : c.shipping;
  const total = c.subtotal - c.discount + shipFee;

  // Inline errors appear when you leave a field, and clear as soon as it's fixed.
  const check = (el: Field) => {
    if (!el.id || !MESSAGES[el.id]) return;
    setErrors((s) => {
      const next = { ...s };
      if (el.checkValidity()) delete next[el.id];
      else next[el.id] = MESSAGES[el.id];
      return next;
    });
  };
  const onBlur = (e: FocusEvent<HTMLFormElement>) => check(e.target as unknown as Field);
  const onInput = (e: FormEvent<HTMLFormElement>) => {
    const el = e.target as Field;
    if (errors[el.id]) check(el);
  };
  const err = (id: string) => !!errors[id];

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (processing) return;
    const fields = Array.from(e.currentTarget.elements).filter((x): x is Field => (x instanceof HTMLInputElement || x instanceof HTMLSelectElement) && !!MESSAGES[x.id]);
    const bad = fields.filter((x) => !x.checkValidity());
    const next: Record<string, string> = {};
    bad.forEach((x) => (next[x.id] = MESSAGES[x.id]));
    setErrors(next);
    setSummary(bad.map((x) => x.id));
    if (bad.length) {
      bad[0].focus(); // the summary above is announced; focus goes to the first field to fix
      return;
    }
    setProcessing(true);
    setServerError(null);
    let start: CheckoutStart;
    try {
      start = await c.checkout({
        contact: { name: f.name, email: f.email, phone: f.phone },
        address: { line: f.address, postcode: f.postcode, city: f.city, state: f.state },
        delivery,
        method: pay,
      });
    } catch (x) {
      setProcessing(false);
      setServerError(problem(x));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (start.next.kind === 'redirect') window.location.assign(start.next.url); // Stripe's test payment page
    else setSandbox({ number: start.order.number, token: start.order.token, total: start.next.total, method: start.next.method });
  };

  const sandboxDone = (outcome: 'paid' | 'failed' | 'cancelled') => {
    const s = sandbox!;
    setSandbox(null);
    if (outcome === 'paid') {
      nav(`/order-confirmation?order=${s.number}&t=${s.token}`);
      return;
    }
    setProcessing(false);
    setServerError(outcome === 'failed' ? 'The test payment was declined. Nothing was charged; your cart is still here, so you can try again.' : 'Payment cancelled. Nothing was charged and your cart is still here.');
    toast(outcome === 'failed' ? 'Payment declined' : 'Payment cancelled', 'info');
  };

  if (c.lines.length === 0 && !processing) {
    return (
      <section className="page-top container text-center pb-5" style={{ minHeight: '60vh' }}>
        <h1>There's nothing to check out yet</h1>
        <p className="text-muted-2 mt-2">Add something to your cart first.</p>
        <Btn to="/shop">Shop all products</Btn>
      </section>
    );
  }

  const remaining = summary.filter((id) => errors[id]);

  return (
    <section className="page-top container-wide pb-5">
      <h1 className="visually-hidden">Checkout</h1>
      <ol className="checkout-steps list-unstyled d-flex flex-wrap gap-3 gap-md-4 mb-4" aria-label="Checkout steps">
        <li className="done"><span className="step-dot"><IconCheck width={14} /></span> <Link to="/cart" className="text-ink">Cart</Link></li>
        <li className="current" aria-current="step"><span className="step-dot">2</span> Details & payment</li>
        <li><span className="step-dot">3</span> Confirmation</li>
      </ol>

      <Form noValidate onSubmit={submit} onBlur={onBlur} onInput={onInput} onChange={onInput} id="checkout-form">
        <div className="row g-4 g-xl-5">

          <div className="col-lg-7">
            {serverError && <div className="alert alert-danger" role="alert">{serverError}</div>}
            {remaining.length > 0 && (
              <div className="alert alert-danger error-summary" role="alert">
                <strong>Check {remaining.length === 1 ? 'one field' : `${remaining.length} fields`} before placing your order:</strong>
                <ul>
                  {remaining.map((id) => (
                    <li key={id}>
                      <a href={`#${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.focus(); }}>{LABELS[id]}</a>: {errors[id]}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <fieldset className="panel mb-3">
              <div className="d-flex justify-content-between align-items-baseline mb-3">
                <legend className="h4 mb-0 w-auto">1. Contact</legend>
                {!user && <Link to="/login" className="small">Have an account? Log in</Link>}
              </div>
              <Row className="g-3">
                <Col md={6}>
                  <Form.Group controlId="co-email">
                    <Form.Label>Email</Form.Label>
                    <Form.Control type="email" inputMode="email" required value={f.email} onChange={set('email')} autoComplete="email" isInvalid={err('co-email')} />
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-email']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group controlId="co-phone">
                    <Form.Label>Mobile number</Form.Label>
                    <Form.Control type="tel" inputMode="tel" required pattern="^(\+?6?0)?1[0-9]{8,9}$" placeholder="012 345 6789" value={f.phone} onChange={set('phone')} autoComplete="tel" isInvalid={err('co-phone')} />
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-phone']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              </Row>
              {!user && <p className="small text-muted-2 mt-3 mb-0">This order earns {c.points} Rewards points. <Link to="/login">Create an account</Link> with the same email to use them.</p>}
            </fieldset>

            <fieldset className="panel mb-3">
              <legend className="h4 mb-3">2. Delivery</legend>
              <Row className="g-3">
                <Col md={8}>
                  <Form.Group controlId="co-name">
                    <Form.Label>Full name</Form.Label>
                    <Form.Control required value={f.name} onChange={set('name')} autoComplete="name" isInvalid={err('co-name')} />
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-name']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="co-postcode">
                    <Form.Label>Postcode</Form.Label>
                    <Form.Control required inputMode="numeric" pattern="[0-9]{5}" maxLength={5} value={f.postcode} onChange={set('postcode')} autoComplete="postal-code" isInvalid={err('co-postcode')} />
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-postcode']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col xs={12}>
                  <Form.Group controlId="co-address">
                    <Form.Label>Address</Form.Label>
                    <Form.Control required value={f.address} onChange={set('address')} autoComplete="street-address" placeholder="House number, street, area" isInvalid={err('co-address')} />
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-address']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group controlId="co-city">
                    <Form.Label>City</Form.Label>
                    <Form.Control required value={f.city} onChange={set('city')} autoComplete="address-level2" isInvalid={err('co-city')} />
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-city']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group controlId="co-state">
                    <Form.Label>State</Form.Label>
                    <Form.Select required value={f.state} onChange={set('state')} isInvalid={err('co-state')}>
                      <option value="">Select state</option>
                      {STATES.map((s) => <option key={s}>{s}</option>)}
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">{MESSAGES['co-state']}</Form.Control.Feedback>
                  </Form.Group>
                </Col>
              </Row>
              <div className="d-grid gap-2 mt-3" role="radiogroup" aria-label="Delivery speed">
                {([
                  ['standard', 'Standard', '2–4 working days', c.shipping === 0 ? 'Free' : formatRM(c.shipping)],
                  ['express', 'Express', 'Next working day (Peninsular only)', formatRM(c.expressFee)],
                ] as const).map(([id, name, note, price]) => (
                  <button key={id} type="button" role="radio" aria-checked={delivery === id} className={`option-tile ${delivery === id ? 'active' : ''}`} onClick={() => setDelivery(id)}>
                    <span className="tick" />
                    <span className="flex-grow-1">
                      <span className="d-block fw-semibold">{name}</span>
                      <span className="small text-muted-2">{note}</span>
                    </span>
                    <span className="fw-semibold">{price}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="panel mb-3">
              <legend className="h4 mb-3">3. Payment</legend>
              <div className="d-grid gap-2" role="radiogroup" aria-label="Payment method">
                {METHODS.map(([id, name, note]) => (
                  <button key={id} type="button" role="radio" aria-checked={pay === id} className={`option-tile ${pay === id ? 'active' : ''}`} onClick={() => setPay(id)}>
                    <span className="tick" />
                    <span>
                      <span className="d-block fw-semibold">{name}</span>
                      <span className="small text-muted-2">{note}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="note-warning mt-3 mb-0">
                <strong>Test mode: no real money moves.</strong>{' '}
                {stripe ? (
                  <>You’ll pay on Stripe’s test page. For a card, use <span className="tabular fw-semibold">4242 4242 4242 4242</span>, any future expiry and any 3 digits; FPX and GrabPay show a test page to approve.</>
                ) : (
                  <>You’ll approve or decline the payment on the Ruvia test gateway in the next step.</>
                )}
              </p>
              <p className="small text-muted-2 mt-3 mb-0 d-flex align-items-center gap-2"><IconLock width={16} /> Card and bank details are entered on the payment page, never on Ruvia.</p>
            </fieldset>

            <div className="d-lg-none">
              <PlaceOrder processing={processing} pay={pay} total={total} />
            </div>
          </div>
          <aside className="col-lg-5 order-first order-lg-last" aria-label="Order summary">
            <div className={`panel order-summary position-sticky ${summaryOpen ? 'is-open' : ''}`} style={{ top: 'calc(var(--header-h) + var(--announce-h) + 1rem)' }}>
              <button type="button" className="summary-toggle d-lg-none" aria-expanded={summaryOpen} aria-controls="summary-body" onClick={() => setSummaryOpen((o) => !o)}>
                <span>{summaryOpen ? 'Hide summary' : 'Show summary'}</span>
                <span className="price">{formatRM(total)}</span>
              </button>
              <div id="summary-body" className="summary-body">
                <h2 className="h4 mb-3 d-none d-lg-block">Order summary</h2>
                <ul className="list-unstyled mb-3 mt-3 mt-lg-0">
                  {c.lines.map((l) => (
                    <li key={l.key} className="d-flex align-items-center gap-3 mb-2">
                      <div style={{ width: 56 }} className="position-relative">
                        <VisualFrame kind={l.product.visual} bundle={bundleKinds(l.product)} title={l.product.name} slug={l.product.slug} sizes="80px" />
                        <span className="qty-badge">{l.qty}</span>
                      </div>
                      <span className="flex-grow-1 small">
                        {l.product.name}
                        {l.packLabel && <span className="d-block text-muted-2">{l.packLabel}</span>}
                      </span>
                      <span className="small fw-semibold">{formatRM(l.unit * l.qty)}</span>
                    </li>
                  ))}
                </ul>
                <SummaryRows />
                {delivery === 'express' && <p className="small text-muted-2 mb-0">Express delivery: {formatRM(c.expressFee)}</p>}
                <div className="d-flex justify-content-between align-items-baseline py-3 hairline mt-2">
                  <span className="fw-semibold">Total</span>
                  <Fade value={total} className="price fs-3">{formatRM(total)}</Fade>
                </div>
              </div>
              <div className="d-none d-lg-block">
                <PlaceOrder processing={processing} pay={pay} total={total} />
              </div>
            </div>
          </aside>
        </div>
      </Form>
      {sandbox && <TestGateway s={sandbox} onDone={sandboxDone} />}
    </section>
  );
}

/** Place order: shows a spinner and stays disabled while the order is saved and the payment starts. */
function PlaceOrder({ processing, pay, total }: { processing: boolean; pay: PayMethod; total: number }) {
  return (
    <>
      <button type="submit" className="btn btn-primary btn-lg w-100" disabled={processing} aria-disabled={processing}>
        {processing ? (
          <>
            <Spinner animation="border" size="sm" aria-hidden /> Processing…
          </>
        ) : (
          <>Pay with {METHOD_NAME[pay]} · {formatRM(total)}</>
        )}
      </button>
      <p className="small text-muted-2 mt-3 mb-0" role="status">
        {processing ? 'Saving your order and opening the payment page.' : (
          <>By placing your order you agree to our <Link to="/help#terms">Terms & Conditions</Link> and <Link to="/help#privacy">Privacy Policy</Link>.</>
        )}
      </p>
    </>
  );
}

/**
 * The built-in test gateway (used until a Stripe test key is set): a stand-in for
 * the bank or card page. Approve, decline or cancel; the store records the result.
 */
function TestGateway({ s, onDone }: { s: Sandbox; onDone: (outcome: 'paid' | 'failed' | 'cancelled') => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [bank, setBank] = useState(BANKS[0]);
  const [error, setError] = useState<string | null>(null);
  const send = async (outcome: 'approve' | 'decline' | 'cancel') => {
    setBusy(outcome);
    setError(null);
    try {
      const r = await api<{ status: 'paid' | 'failed' | 'cancelled' }>(`/payments/sandbox/${s.number}`, { t: s.token, outcome, bank: s.method === 'fpx' ? bank : undefined });
      onDone(r.status);
    } catch (e) {
      setBusy(null);
      setError(problem(e));
    }
  };
  return (
    <Modal show centered backdrop="static" keyboard={false} onHide={() => void send('cancel')} aria-labelledby="gw-title">
      <Modal.Header closeButton={!busy}>
        <Modal.Title id="gw-title" className="h5">Ruvia test gateway</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="note-warning mb-3"><strong>Test payment.</strong> No real money moves.</p>
        <dl className="d-flex justify-content-between mb-3">
          <div><dt className="small text-muted-2 fw-normal">Order</dt><dd className="mb-0 fw-semibold">#{s.number}</dd></div>
          <div className="text-end"><dt className="small text-muted-2 fw-normal">Amount</dt><dd className="mb-0 price">{formatRM(s.total)}</dd></div>
        </dl>
        {s.method === 'fpx' && (
          <Form.Group controlId="gw-bank" className="mb-2">
            <Form.Label>Bank</Form.Label>
            <Form.Select value={bank} onChange={(e) => setBank(e.target.value)}>
              {BANKS.map((b) => <option key={b}>{b}</option>)}
            </Form.Select>
          </Form.Group>
        )}
        {s.method === 'card' && <p className="small text-muted-2 mb-2">Card payment with the test card ending 4242. No card details are needed here.</p>}
        {s.method === 'grabpay' && <p className="small text-muted-2 mb-2">GrabPay wallet payment.</p>}
        {error && <div className="alert alert-danger small mt-3 mb-0" role="alert">{error}</div>}
      </Modal.Body>
      <Modal.Footer className="justify-content-between">
        <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => void send('decline')}>
          {busy === 'decline' ? 'Declining…' : 'Decline'}
        </button>
        <button type="button" className="btn btn-primary" disabled={!!busy} onClick={() => void send('approve')}>
          {busy === 'approve' ? <><Spinner animation="border" size="sm" aria-hidden /> Approving…</> : `Approve ${formatRM(s.total)}`}
        </button>
      </Modal.Footer>
    </Modal>
  );
}
