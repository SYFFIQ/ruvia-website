import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Form from 'react-bootstrap/Form';
import InputGroup from 'react-bootstrap/InputGroup';
import { PRODUCTS, formatRM } from '../data/products';
import { useCart, useUI } from '../state/store';
import { Fade, ProductCard, Qty, bundleKinds, useRemoveLine } from '../components/Commerce';
import { VisualFrame } from '../components/ProductVisual';
import { FreeShipping } from '../components/Overlays';
import { Btn } from '../components/Btn';
import { GacHalf } from '../components/GacFruitArt';
import { IconArrowLeft, IconClose, IconLock } from '../components/Icons';
import { useReducedMotion } from '../lib/env';

export function SummaryRows() {
  const c = useCart();
  return (
    <dl className="summary-rows">
      <div><dt>Subtotal</dt><dd><Fade value={c.subtotal}>{formatRM(c.subtotal)}</Fade></dd></div>
      {c.savings > 0 && <div className="is-saving"><dt>Bundle savings</dt><dd>−{formatRM(c.savings)}</dd></div>}
      {c.discount > 0 && <div className="is-saving"><dt>Voucher {c.voucher?.code}</dt><dd>−{formatRM(c.discount)}</dd></div>}
      <div><dt>Delivery</dt><dd>{c.shipping === 0 ? 'Free' : formatRM(c.shipping)}</dd></div>
      <div><dt>Points you'll earn</dt><dd>{c.points} pts</dd></div>
    </dl>
  );
}

export default function Cart() {
  const c = useCart();
  const { toast } = useUI();
  const remove = useRemoveLine();
  const reduced = useReducedMotion();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const apply = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || checking) return;
    setChecking(true);
    const problem = await c.applyVoucher(code);
    setChecking(false);
    if (problem) return setError(problem);
    setError('');
    toast(`${code.trim().toUpperCase()} applied`);
    setCode('');
  };

  // "Complete your routine": products that share a goal with what's in the cart.
  const inCart = new Set(c.lines.map((l) => l.slug));
  const goals = new Set(c.lines.flatMap((l) => l.product.goals));
  const upsell = PRODUCTS.filter((p) => !inCart.has(p.slug) && !p.bundle)
    .map((p) => ({ p, score: p.goals.filter((g) => goals.has(g)).length }))
    .sort((a, b) => b.score - a.score || b.p.rating - a.p.rating)
    .slice(0, 4)
    .map((x) => x.p);

  if (c.lines.length === 0) {
    return (
      <section className="page-top container-wide text-center pb-5">
        <div className="d-inline-block mb-3"><GacHalf size={120} /></div>
        <h1>Your cart is empty</h1>
        <p className="lead mx-auto mt-2">Most people start with PURE RTD Shots or the Kitchen Trio.</p>
        <div className="d-flex justify-content-center flex-wrap gap-2 mt-3">
          <Btn to="/shop" size="lg">Shop all products</Btn>
          <Btn to="/product/pure-rtd-shots" size="lg" variant="ghost">See PURE RTD Shots</Btn>
        </div>
        <div className="row g-3 g-lg-4 mt-4 text-start">
          {['pure-rtd-shots', 'antioxidant-gummies', 'revitalizing-anti-aging-serum', 'kitchen-trio'].map((s) => {
            const p = PRODUCTS.find((x) => x.slug === s)!;
            return <div key={s} className="col-6 col-lg-3"><ProductCard p={p} /></div>;
          })}
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="page-top container-wide">
        <h1 className="mb-4">Your cart <span className="t-count">({c.count})</span></h1>
        <div className="row g-4 g-xl-5">
          <div className="col-lg-7 col-xl-8">
            <div className="rv-card mb-2"><FreeShipping /></div>
            <ul className="list-unstyled mb-4">
              <AnimatePresence initial={false}>
                {c.lines.map((l) => (
                  <motion.li
                    key={l.key}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, borderBottomWidth: 0 }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="cart-row"
                  >
                    <Link to={`/product/${l.slug}`} className="cart-thumb" aria-label={l.product.name}>
                      <VisualFrame kind={l.product.visual} bundle={bundleKinds(l.product)} title={l.product.name} slug={l.product.slug} sizes="120px" />
                    </Link>
                    <div className="cart-main">
                      <Link to={`/product/${l.slug}`} className="text-ink text-decoration-none fw-semibold fs-5">{l.product.name}</Link>
                      <div className="small text-muted-2">{l.packLabel ?? l.product.size} · {formatRM(l.unit)} each</div>
                      <div className="d-flex align-items-center gap-3 mt-2">
                        <Qty small value={l.qty} onChange={(v) => c.setQty(l.key, v)} label={`Quantity of ${l.product.name}`} />
                        <button type="button" className="btn-link-plain small" onClick={() => remove(l.key)}>Remove</button>
                      </div>
                    </div>
                    <div className="cart-total text-end">
                      <Fade value={l.unit * l.qty} className="price fs-5">{formatRM(l.unit * l.qty)}</Fade>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <Link to="/shop" className="d-inline-flex align-items-center gap-2"><IconArrowLeft width={18} /> Continue shopping</Link>
          </div>

          <aside className="col-lg-5 col-xl-4" aria-label="Order summary">
            <div className="panel position-sticky" style={{ top: 'calc(var(--header-h) + var(--announce-h) + 1rem)' }}>
              <h2 className="h4 mb-3">Order summary</h2>
              <Form onSubmit={apply} noValidate className="mb-3">
                <Form.Label htmlFor="voucher" className="small">Voucher or promo code</Form.Label>
                <InputGroup hasValidation>
                  <Form.Control id="voucher" value={code} onChange={(e) => setCode(e.target.value)} placeholder="RUVIA10" isInvalid={!!error} />
                  <button type="submit" className="btn btn-ghost" disabled={checking}>{checking ? 'Checking…' : 'Apply'}</button>
                  <Form.Control.Feedback type="invalid">{error}</Form.Control.Feedback>
                </InputGroup>
              </Form>
              {c.voucher && (
                <button type="button" className="chip mb-3" onClick={c.removeVoucher} aria-label={`Remove voucher ${c.voucher.code}`} title={c.voucher.label}>
                  {c.voucher.code} applied <IconClose />
                </button>
              )}
              <SummaryRows />
              <div className="d-flex justify-content-between align-items-baseline py-3 hairline mt-2">
                <span className="fw-semibold">Total</span>
                <Fade value={c.total} className="price fs-3">{formatRM(c.total)}</Fade>
              </div>
              <Btn to="/checkout" size="lg" className="w-100">
                <IconLock width={18} /> Secure checkout
              </Btn>
              <p className="small text-muted-2 text-center mt-3 mb-0">FPX, Visa, Mastercard and GrabPay</p>
            </div>
          </aside>
        </div>
      </section>

      <section className="section-sm container-wide">
        <h2 className="mb-3">Complete your routine</h2>
        <div className="row g-3 g-lg-4">
          {upsell.map((p) => (
            <div key={p.slug} className="col-6 col-lg-3"><ProductCard p={p} /></div>
          ))}
        </div>
      </section>
    </>
  );
}
