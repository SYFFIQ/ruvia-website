import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import Spinner from 'react-bootstrap/Spinner';
import { formatRM } from '../data/products';
import { RECIPES } from '../data/recipes';
import { LAST_ORDER_KEY, useCart, useUI, type Order } from '../state/store';
import { Btn } from '../components/Btn';
import { PlateArt } from '../components/RecipeArt';
import { api, problem } from '../lib/api';
import { store, useReducedMotion } from '../lib/env';

/** The order from the link (after paying), else the last one placed in this browser. */
function useOrderRef() {
  const [params] = useSearchParams();
  const fromLink = params.get('order') && params.get('t') ? { number: params.get('order')!, token: params.get('t')! } : null;
  return fromLink ?? store.get<{ number: string; token: string } | null>(LAST_ORDER_KEY, null);
}

export default function Confirmation() {
  const ref = useOrderRef();
  const cart = useCart();
  const { refreshUser } = useUI();
  const reduced = useReducedMotion();
  const [o, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const cleared = useRef(false);

  const load = useCallback(async () => {
    if (!ref) return;
    setChecking(true);
    try {
      const r = await api<{ order: Order }>(`/orders/${encodeURIComponent(ref.number)}?t=${encodeURIComponent(ref.token)}`);
      setOrder(r.order);
      setError(null);
    } catch (e) {
      setError(problem(e));
    } finally {
      setChecking(false);
    }
  }, [ref?.number, ref?.token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => void load(), [load]);

  // Once the order is paid (or the bank is still confirming it), the cart has done its job.
  useEffect(() => {
    if (!o || o.status === 'failed' || cleared.current) return;
    cleared.current = true;
    store.set(LAST_ORDER_KEY, ref);
    cart.clear();
    if (o.status === 'paid') void refreshUser();
  }, [o]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ref || (error && !o)) {
    return (
      <section className="page-top container text-center pb-5" style={{ minHeight: '60vh' }}>
        <h1>{ref ? 'We couldn’t load your order' : 'No recent order'}</h1>
        <p className="text-muted-2 mt-2">{ref ? error : 'When you place an order, its confirmation shows here.'}</p>
        <div className="d-flex justify-content-center gap-2">
          {ref && <Btn onClick={() => void load()}>Try again</Btn>}
          <Btn to="/shop" variant={ref ? 'ghost' : undefined}>Shop all products</Btn>
        </div>
      </section>
    );
  }
  if (!o) {
    return (
      <section className="page-top container text-center pb-5" style={{ minHeight: '60vh' }} aria-busy="true">
        <Spinner animation="border" role="status"><span className="visually-hidden">Loading your order</span></Spinner>
      </section>
    );
  }

  if (o.status === 'failed') {
    return (
      <section className="page-top container text-center pb-5" style={{ minHeight: '60vh', maxWidth: 720 }}>
        <h1>Your payment didn’t go through</h1>
        <p className="lead mx-auto mt-2">Order #{o.number} was cancelled{o.cancelReason ? `: ${o.cancelReason.toLowerCase()}` : ''}. Nothing was charged.</p>
        <Btn to="/checkout" size="lg">Back to checkout</Btn>
      </section>
    );
  }

  const paid = o.status === 'paid';
  const first = o.name.split(' ')[0] || 'there';
  const arrive = new Date(o.date);
  arrive.setDate(arrive.getDate() + (o.delivery === 'express' ? 1 : 3));
  const recipe = o.lines.some((l) => l.slug === 'gac-fruit-paste' || l.slug === 'kitchen-trio') ? RECIPES[0] : RECIPES[2];
  const steps = ['Ordered', 'Packed', 'Shipped', 'Delivered'];

  return (
    <section className="page-top container pb-5" style={{ maxWidth: 960 }}>
      {/* The tick and the heading appear together, within 0.4 s. */}
      <div className="text-center">
        {paid && (
          <svg viewBox="0 0 96 96" className="confirm-check mb-3 mx-auto d-block" aria-hidden>
            <circle cx="48" cy="48" r="46" style={{ fill: 'var(--rv-success)' }} />
            <motion.path
              d="M28 49l13 13 27-29"
              fill="none"
              style={{ stroke: 'var(--rv-card)' }}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </svg>
        )}
        <h1>{paid ? `Thank you, ${first}. Your order is confirmed.` : `Thank you, ${first}. We’re confirming your payment.`}</h1>
        <p className="lead mx-auto mt-2">
          {paid ? `We’ll send updates to ${o.email}.` : 'Your bank is still confirming the payment. This page updates when you check again.'}
        </p>
        {!paid && (
          <Btn onClick={() => void load()} disabled={checking}>
            {checking ? 'Checking…' : 'Check again'}
          </Btn>
        )}
      </div>

      <div className="panel confirm-summary mt-4">
        <dl>
          <div><dt>Order number</dt><dd>#{o.number}</dd></div>
          <div><dt>{paid ? 'Total paid' : 'Total'}</dt><dd>{formatRM(o.total)}</dd></div>
          <div><dt>Arrives by</dt><dd>{arrive.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long' })}</dd></div>
          <div><dt>Delivering to</dt><dd className="fw-normal">{o.name}, {o.address}</dd></div>
        </dl>
        <div className="track-steps mt-4" style={{ ['--steps' as string]: steps.length }}>
          {steps.map((s, i) => (
            <div key={s} className={i === 0 ? 'done' : ''}>
              <div className="step-bar">
                <motion.i initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: i === 0 ? 1 : 0 }} transition={{ duration: 0.4, ease: 'easeOut' }} />
              </div>
              <div className="step-label">{s}</div>
            </div>
          ))}
        </div>
        <Link to="/account" className="d-inline-block mt-3 small fw-semibold">Track it in your account</Link>
      </div>

      <div className="row g-3 mt-1">
        <div className="col-md-7">
          <div className="panel h-100">
            <h2 className="h5 mb-3">Items</h2>
            {o.lines.map((l, i) => (
              <div key={`${l.slug}-${i}`} className="d-flex justify-content-between small mb-2">
                <span>{l.name} × {l.qty}</span>
                <span>{formatRM(l.price * l.qty)}</span>
              </div>
            ))}
            {o.savings > 0 && <div className="d-flex justify-content-between small text-success-ink mb-2"><span>Savings</span><span>−{formatRM(o.savings)}</span></div>}
            <div className="d-flex justify-content-between small mb-2"><span>Delivery</span><span>{o.shipping ? formatRM(o.shipping) : 'Free'}</span></div>
            <div className="d-flex justify-content-between fw-semibold pt-2 hairline mt-2"><span>{paid ? `Paid with ${o.payment}` : o.payment}</span><span>{formatRM(o.total)}</span></div>
          </div>
        </div>
        <div className="col-md-5">
          <div className="panel h-100">
            <h2 className="h5">{paid ? `You earned ${o.points} points` : `This order earns ${o.points} points`}</h2>
            <p className="text-muted-2 small">Points are added to the account with {o.email} once the payment is confirmed.</p>
            <Btn to="/membership" variant="ghost" size="sm">See Rewards</Btn>
          </div>
        </div>
      </div>

      <Link to={`/recipes/${recipe.slug}`} className="confirm-recipe mt-3">
        <div className="confirm-recipe-img"><PlateArt palette={recipe.palette} seed={3} label={recipe.name} /></div>
        <div>
          <span className="small text-muted-2">While you wait</span>
          <h2 className="h5 mb-1">Cook {recipe.name}</h2>
          <span className="small text-muted-2">Ready in {recipe.minutes} minutes. Open the recipe</span>
        </div>
      </Link>

      <div className="d-flex flex-wrap justify-content-center gap-2 mt-4">
        <Btn to="/shop" size="lg">Continue shopping</Btn>
        <Btn to="/account" size="lg" variant="ghost">View my orders</Btn>
      </div>
    </section>
  );
}
