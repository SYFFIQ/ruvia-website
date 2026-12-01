import { useRef, useState, type FormEvent } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { Link } from 'react-router-dom';
import Form from 'react-bootstrap/Form';
import InputGroup from 'react-bootstrap/InputGroup';
import { useUI } from '../state/store';
import { CATEGORIES } from '../data/products';
import { Brand } from './Header';
import { Btn } from './Btn';
import { useReducedMotion } from '../lib/env';

/** The big outlined wordmark rises out of the footer's bottom edge and tightens up as you reach the end of the page. */
function FooterWord() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] });
  const y = useTransform(scrollYProgress, [0, 1], ['60%', '0%']);
  const letterSpacing = useTransform(scrollYProgress, [0, 1], ['0.08em', '-0.06em']);
  return (
    <motion.div ref={ref} className="footer-word text-center" aria-hidden style={reduced ? undefined : { y, letterSpacing }}>
      Ruvia
    </motion.div>
  );
}

/** Dark footer: newsletter, four link columns, certification and payment marks. */
export function Footer() {
  const { toast } = useUI();
  const [email, setEmail] = useState('');
  const [invalid, setInvalid] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setEmail('');
    toast('Subscribed. Your RM 10 welcome code is on its way.');
  };
  return (
    <footer className="site-footer" data-bs-theme="dark">
      <div className="container-wide">
        <div className="row g-4 g-lg-5">
          <div className="col-lg-4">
            <Brand />
            <h2 className="h4 mt-4 mb-2">Get RM 10 off your first order.</h2>
            <p className="text-muted-2 measure-sm">One email a fortnight: new recipes, harvest updates from Perlis and member-only offers.</p>
            <Form noValidate onSubmit={submit} className="mt-3" style={{ maxWidth: 420 }}>
              <Form.Label htmlFor="newsletter" className="visually-hidden">Email address</Form.Label>
              <InputGroup hasValidation>
                <Form.Control id="newsletter" type="email" inputMode="email" placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} isInvalid={invalid} style={{ borderRadius: '50rem 0 0 50rem' }} />
                <Btn type="submit" className="rounded-end-pill">Subscribe</Btn>
                <Form.Control.Feedback type="invalid">Enter an email address like name@email.com.</Form.Control.Feedback>
              </InputGroup>
              <Form.Text className="text-muted-2">By subscribing you agree to our Privacy Policy (PDPA 2010).</Form.Text>
            </Form>
          </div>
          <div className="col-6 col-md-3 col-lg-2">
            <h3>Shop</h3>
            <ul>
              <li><Link to="/shop">All products</Link></li>
              {CATEGORIES.map((c) => (
                <li key={c.id}><Link to={`/shop?cat=${c.id}`}>{c.name}</Link></li>
              ))}
            </ul>
          </div>
          <div className="col-6 col-md-3 col-lg-2">
            <h3>Learn</h3>
            <ul>
              <li><Link to="/gac-fruit-101">Gac Fruit 101</Link></li>
              <li><Link to="/recipes">Recipes</Link></li>
              <li><Link to="/farm-to-bottle">Farm-to-Bottle</Link></li>
              <li><Link to="/farm-to-bottle#trace">Trace your batch</Link></li>
            </ul>
          </div>
          <div className="col-6 col-md-3 col-lg-2">
            <h3>Help</h3>
            <ul>
              <li><Link to="/help#contact">Contact us</Link></li>
              <li><Link to="/help#faqs">FAQs</Link></li>
              <li><Link to="/help#shipping">Shipping & returns</Link></li>
              <li><Link to="/help#privacy">Privacy Policy</Link></li>
              <li><Link to="/help#terms">Terms & Conditions</Link></li>
            </ul>
          </div>
          <div className="col-6 col-md-3 col-lg-2">
            <h3>Company</h3>
            <ul>
              <li><Link to="/about">About us</Link></li>
              <li><Link to="/membership">Ruvia Rewards</Link></li>
              <li><a href="#/" onClick={(e) => e.preventDefault()}>Instagram</a></li>
              <li><a href="#/" onClick={(e) => e.preventDefault()}>TikTok</a></li>
              <li><a href="#/" onClick={(e) => e.preventDefault()}>Facebook</a></li>
            </ul>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-4 mt-5 pt-4 hairline">
          <div className="d-flex align-items-center gap-3">
            <span className="cert">Halal<br />logo</span>
            <span className="cert">myGAP<br />logo</span>
            <span className="small text-muted-2 measure-sm">Certification marks go here once the group has the approved artwork.</span>
          </div>
          <ul className="d-flex flex-wrap gap-2" aria-label="Payment methods">
            {['FPX', 'Visa', 'Mastercard', 'GrabPay'].map((p) => <li key={p} className="pay mt-0">{p}</li>)}
          </ul>
        </div>
        <div className="d-flex flex-wrap justify-content-between gap-2 small text-muted-2 mt-4">
          <span>© 2026 Ruvia. ICT552 E-Commerce Technology course project. Payments run in test mode; no real money is taken.</span>
          <span>Made in Perlis, Malaysia</span>
        </div>
        <FooterWord />
      </div>
    </footer>
  );
}
