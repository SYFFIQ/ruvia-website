import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Accordion from 'react-bootstrap/Accordion';
import Form from 'react-bootstrap/Form';
import Table from 'react-bootstrap/Table';
import Row from 'react-bootstrap/Row';
import Col from 'react-bootstrap/Col';
import { Btn } from '../components/Btn';
import { IconChat, IconCheck, IconLock, IconMail, IconReturn, IconSearch, IconShield } from '../components/Icons';
import { useReducedMotion } from '../lib/env';

const FAQS = [
  { q: 'Are Ruvia products Halal?', a: 'Yes. All our ingredients come from JAKIM-recognised Halal-certified suppliers. Certificate details will be listed here once issued.' },
  { q: 'How do I trace my batch?', a: 'Find the batch code beside the expiry date and enter it on the Farm-to-Bottle page, or scan the QR code on the label.' },
  { q: 'How long does delivery take?', a: 'Standard delivery takes 2–4 working days in Peninsular Malaysia and 4–7 in Sabah, Sarawak and Labuan. Express is next working day in Peninsular Malaysia.' },
  { q: 'What does Gac fruit taste like?', a: 'Mild and slightly earthy. On its own it isn’t sweet, which is why we pair it with passion fruit, oat milk or savoury dishes.' },
  { q: 'How do I earn and use Rewards points?', a: 'You earn a point for every RM 1 you spend and 20 points per review. Redeem them at checkout for vouchers, free delivery or free products.' },
  { q: 'Can I take PURE RTD Shots every day?', a: 'Yes, one shot a day is the suggested serving. Speak to a healthcare professional first if you are pregnant or taking medication.' },
  { q: 'Do you ship outside Malaysia?', a: 'Not yet. We plan to ship to Singapore and Brunei next.' },
];

function highlight(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export default function Help() {
  const [q, setQ] = useState('');
  const [validated, setValidated] = useState(false);
  const [sent, setSent] = useState(false);
  const location = useLocation();
  const reduced = useReducedMotion();
  const faqs = useMemo(() => FAQS.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q.trim().toLowerCase())), [q]);

  useEffect(() => {
    if (!location.hash) return;
    const t = window.setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 0);
    return () => window.clearTimeout(t);
  }, [location.hash]);

  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setValidated(true);
    if (!e.currentTarget.checkValidity()) return;
    setSent(true);
  };
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView();

  return (
    <>
      <header className="page-hero text-center">
        <div className="container" style={{ maxWidth: 820 }}>
          <h1>How can we help?</h1>
          <form role="search" className="help-search mt-3" onSubmit={(e) => { e.preventDefault(); jump('faqs'); }}>
            <label htmlFor="help-q" className="visually-hidden">Search help</label>
            <IconSearch width={22} />
            <input id="help-q" className="form-control" placeholder="Search delivery, returns, rewards…" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
        </div>
      </header>

      <nav className="container-wide pb-4" aria-label="Help topics">
        <div className="row g-3">
          {[
            ['contact', IconChat, 'Contact us', 'Chat, email, form'],
            ['faqs', IconSearch, 'FAQs', 'Quick answers'],
            ['shipping', IconReturn, 'Shipping & returns', 'Rates, times, refunds'],
            ['privacy', IconLock, 'Privacy Policy', 'PDPA 2010'],
            ['terms', IconShield, 'Terms & Conditions', 'Orders, rewards, draws'],
          ].map(([id, Icon, t, s]) => {
            const I = Icon as typeof IconChat;
            return (
              <div key={id as string} className="col-6 col-md-4 col-xl">
                <button type="button" className="topic-tile" onClick={() => jump(id as string)}>
                  <I width={22} />
                  <span className="d-block fw-semibold mt-2">{t as string}</span>
                  <span className="small text-muted-2">{s as string}</span>
                </button>
              </div>
            );
          })}
        </div>
      </nav>

      <section id="faqs" className="section-sm container-wide">
        <div className="row g-5">
          <div className="col-lg-4"><h2>FAQs</h2></div>
          <div className="col-lg-8">
            {faqs.length ? (
              <Accordion defaultActiveKey="0" flush>
                {faqs.map((f, i) => (
                  <Accordion.Item key={f.q} eventKey={String(i)}>
                    <Accordion.Header>{highlight(f.q, q.trim())}</Accordion.Header>
                    <Accordion.Body>{highlight(f.a, q.trim())}</Accordion.Body>
                  </Accordion.Item>
                ))}
              </Accordion>
            ) : (
              <p className="text-muted-2">No answers match “{q}”. Send us a message below and we’ll reply within a working day.</p>
            )}
          </div>
        </div>
      </section>

      <section id="contact" className="section-sm container-wide">
        <div className="row g-5">
          <div className="col-lg-4">
            <h2 className="mb-3">Contact us</h2>
            <Btn href="#/help" size="lg" onClick={(e) => e.preventDefault()}>
              <IconChat width={18} /> Chat on WhatsApp
            </Btn>
            <dl className="contact-list mt-4">
              <div><dt>WhatsApp</dt><dd>+60 1X-XXX XXXX</dd></div>
              <div><dt>Email</dt><dd>hello@ruvia.my</dd></div>
              <div><dt>Hours</dt><dd>Mon–Fri, 9am–6pm</dd></div>
              <div><dt>Reply time</dt><dd>Within 1 working day</dd></div>
            </dl>
            <p className="small text-muted-2">Contact details are placeholders until the team confirms them.</p>
          </div>
          <div className="col-lg-8">
            <div className="panel">
              <AnimatePresence mode="wait">
                {sent ? (
                  <motion.div key="ok" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="text-center py-5">
                    <span className="sent-check"><IconCheck width={34} /></span>
                    <h2 className="h3 mt-4">Message sent</h2>
                    <p className="text-muted-2">We’ll reply within one working day.</p>
                    <button type="button" className="btn-link-plain" onClick={() => { setSent(false); setValidated(false); }}>Send another message</button>
                  </motion.div>
                ) : (
                  <motion.div key="form" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                    <h2 className="h4 mb-3 d-flex align-items-center gap-2"><IconMail width={22} /> Send us a message</h2>
                    <Form noValidate validated={validated} onSubmit={send}>
                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Group controlId="c-name">
                            <Form.Label>Name</Form.Label>
                            <Form.Control required autoComplete="name" />
                            <Form.Control.Feedback type="invalid">Enter your name.</Form.Control.Feedback>
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group controlId="c-email">
                            <Form.Label>Email</Form.Label>
                            <Form.Control type="email" required autoComplete="email" />
                            <Form.Control.Feedback type="invalid">Enter an email we can reply to.</Form.Control.Feedback>
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group controlId="c-topic">
                            <Form.Label>Topic</Form.Label>
                            <Form.Select>
                              <option>Order or delivery</option>
                              <option>Product question</option>
                              <option>Rewards</option>
                              <option>Something else</option>
                            </Form.Select>
                          </Form.Group>
                        </Col>
                        <Col md={6}>
                          <Form.Group controlId="c-order">
                            <Form.Label>Order number (optional)</Form.Label>
                            <Form.Control placeholder="RV-000000" />
                          </Form.Group>
                        </Col>
                        <Col xs={12}>
                          <Form.Group controlId="c-msg">
                            <Form.Label>Message</Form.Label>
                            <Form.Control as="textarea" rows={4} required minLength={10} />
                            <Form.Control.Feedback type="invalid">Tell us a little more (at least 10 characters).</Form.Control.Feedback>
                          </Form.Group>
                        </Col>
                      </Row>
                      <Btn type="submit" className="mt-3">Send message</Btn>
                    </Form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      <section id="shipping" className="section-sm container-wide">
        <div className="row g-5">
          <div className="col-lg-4"><h2>Shipping and returns</h2></div>
          <div className="col-lg-8">
            <div className="panel p-0 overflow-hidden mb-3">
              <Table responsive className="mb-0">
                <thead>
                  <tr><th scope="col">Region</th><th scope="col">Standard</th><th scope="col">Express</th><th scope="col">Free delivery</th></tr>
                </thead>
                <tbody>
                  <tr><td>Peninsular Malaysia</td><td>2–4 days · RM 8</td><td>Next day · RM 15</td><td>Over RM 80</td></tr>
                  <tr><td>Sabah, Sarawak, Labuan</td><td>4–7 days · RM 15</td><td>Not available</td><td>Over RM 120</td></tr>
                </tbody>
              </Table>
            </div>
            <p className="text-muted-2 measure">Returns: unopened items can be returned within 14 days. Damaged or wrong items are replaced free. Refunds go back to your original payment method within 5–7 working days.</p>
          </div>
        </div>
      </section>

      <section id="privacy" className="section-sm container-wide">
        <div className="row g-5">
          <div className="col-lg-4"><h2>Privacy Policy</h2></div>
          <div className="col-lg-8 legal">
            <p>How Ruvia collects, uses and protects your personal data under Malaysia’s Personal Data Protection Act 2010 (PDPA).</p>
            <ul>
              <li><strong>What we collect:</strong> account details, order history, delivery address and a payment reference (never full card numbers).</li>
              <li><strong>Why:</strong> to fulfil orders, run Rewards, and send marketing only if you opt in.</li>
              <li><strong>Who we share it with:</strong> couriers and our payment gateway, only as needed to deliver your order.</li>
              <li><strong>Your rights:</strong> access, correct or delete your data, and withdraw consent at any time by emailing us.</li>
            </ul>
            <p className="small text-muted-2">Placeholder policy: replace it with the final one before launch.</p>
          </div>
        </div>
      </section>

      <section id="terms" className="section-sm container-wide pb-5">
        <div className="row g-5">
          <div className="col-lg-4"><h2>Terms and Conditions</h2></div>
          <div className="col-lg-8 legal">
            <ul>
              <li><strong>Orders and pricing:</strong> prices include SST. An order is confirmed once payment succeeds.</li>
              <li><strong>Rewards points:</strong> 1 point per RM 1 spent; points expire after 12 months and have no cash value.</li>
              <li><strong>Monthly lucky draw:</strong> open to Malaysian residents aged 18+ with a Rewards account; one entry per RM 20 spent.</li>
              <li><strong>Product information:</strong> our products are not intended to diagnose, treat, cure or prevent any disease.</li>
            </ul>
            <p className="small text-muted-2">Placeholder terms: replace them with the final ones before launch.</p>
          </div>
        </div>
      </section>
    </>
  );
}
