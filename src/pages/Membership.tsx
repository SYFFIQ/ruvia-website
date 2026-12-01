import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import Table from 'react-bootstrap/Table';
import Accordion from 'react-bootstrap/Accordion';
import { productBySlug } from '../data/products';
import { useUI } from '../state/store';
import { PageHero, bundleKinds } from '../components/Commerce';
import { SplitText } from '../components/Motion';
import { VisualFrame } from '../components/ProductVisual';
import { Btn } from '../components/Btn';
import { GacMark, IconGift, IconSpark, IconUser } from '../components/Icons';
import { useCoarsePointer, useReducedMotion } from '../lib/env';

/** The member card stays a dark card object: a 4° tilt toward the pointer and a sheen on hover. */
export function MemberCard({ name = 'Your name', points = 120 }: { name?: string; points?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const coarse = useCoarsePointer();
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    if (reduced || coarse || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`;
  };
  const reset = () => {
    if (ref.current) ref.current.style.transform = '';
  };
  return (
    <div ref={ref} className="member-card" data-bs-theme="dark" onPointerMove={tilt} onPointerLeave={reset}>
      <span className="holo" aria-hidden />
      <div className="d-flex justify-content-between align-items-start position-relative">
        <span className="d-flex align-items-center gap-2 fw-semibold"><GacMark width={28} /> Ruvia Rewards</span>
        <span className="small">Member</span>
      </div>
      <div className="position-relative mt-auto">
        <div className="small text-muted-2">Points</div>
        <div className="member-points tabular">{points.toLocaleString()}</div>
        <div className="d-flex justify-content-between align-items-end mt-2">
          <span className="fw-semibold">{name}</span>
          <span className="small text-muted-2 tabular">RV 2611 0420</span>
        </div>
      </div>
    </div>
  );
}

/** Time to the draw, updated once a minute (no ticking seconds). */
function useDrawCountdown() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const ms = end.getTime() - now.getTime();
  return {
    end,
    d: Math.floor(ms / 8.64e7),
    h: Math.floor((ms % 8.64e7) / 3.6e6),
    m: Math.floor((ms % 3.6e6) / 6e4),
  };
}

export default function Membership() {
  const { user } = useUI();
  const cd = useDrawCountdown();
  const prize = productBySlug('inside-out-glow-set')!;
  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', to: '/' }, { label: 'Rewards' }]}
        title="Ruvia Rewards"
        lead="Free to join. Earn points on every order, get member-only promotions and a chance to win in our monthly lucky draw."
        aside={<MemberCard name={user?.name ?? 'Your name'} points={user?.points ?? 120} />}
      >
        <div className="d-flex flex-wrap gap-2 mt-4">
          <Btn to={user ? '/account' : '/login'} size="lg">{user ? 'See my points' : 'Join free'}</Btn>
          {!user && <Btn to="/login" size="lg" variant="ghost">I’m a member, log in</Btn>}
        </div>
      </PageHero>

      <section className="section container-wide">
        <h2 className="mb-4"><SplitText text="How it works" /></h2>
        <ol className="list-unstyled row g-3 mb-0">
          {[
            { i: IconUser, t: 'Join', b: 'Create a free account in under a minute and get 50 welcome points.' },
            { i: IconSpark, t: 'Earn', b: 'One point for every RM 1 you spend, plus 20 bonus points for each review.' },
            { i: IconGift, t: 'Redeem', b: 'Swap points for vouchers, free products and free delivery.' },
          ].map((s, k) => (
            <li key={s.t} className="col-md-4">
              <div className="how-step rv-card">
                <div className="d-flex justify-content-between"><s.i className="how-icon" /><span className="how-num">{k + 1}</span></div>
                <h3 className="h5 mt-3">{s.t}</h3>
                <p className="text-muted-2 mb-0">{s.b}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="section-sm container-wide pt-0">
        <div className="row g-4">
          <div className="col-lg-4">
            <h2><SplitText text="What points get you" /></h2>
          </div>
          <div className="col-lg-8">
            <div className="panel p-0 overflow-hidden">
              <Table hover responsive className="mb-0 align-middle">
                <thead>
                  <tr><th scope="col">Reward</th><th scope="col">Points</th><th scope="col">Good for</th></tr>
                </thead>
                <tbody>
                  <tr><td>RM 5 voucher</td><td className="tabular">100</td><td>Any order</td></tr>
                  <tr><td>Free delivery</td><td className="tabular">150</td><td>One order</td></tr>
                  <tr><td>RM 15 voucher</td><td className="tabular">250</td><td>Orders over RM 60</td></tr>
                  <tr><td>Free PURE RTD Shots pack</td><td className="tabular">400</td><td>Added to your next order</td></tr>
                  <tr><td>Birthday treat</td><td>Free</td><td>Your birthday month</td></tr>
                </tbody>
              </Table>
            </div>
          </div>
        </div>
      </section>

      <section className="section container-wide">
        <h2 className="mb-4"><SplitText text="Member-only promotions" /></h2>
        <div className="row g-3">
          {[
            { p: 'inside-out-glow-set', t: 'Double points on bundles', n: 'Members only, until the end of the month' },
            { p: 'spf-50-sunscreen', t: '15% off skincare with PERLIS15', n: 'Use code PERLIS15 at checkout' },
            { p: 'gac-plant-based-latte', t: 'Early access to new launches', n: 'Members hear about new products first' },
          ].map((x) => {
            const pr = productBySlug(x.p)!;
            return (
              <div key={x.t} className="col-md-4">
                <Link to={`/product/${pr.slug}`} className="promo-card">
                  <VisualFrame kind={pr.visual} bundle={bundleKinds(pr)} title={pr.name} slug={pr.slug} />
                  <div className="p-2 pt-3">
                    <h3 className="h5 mb-1">{x.t}</h3>
                    <p className="small text-muted-2 mb-0">{x.n}</p>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      <section className="section-sm container-wide pt-0">
        <div className="panel">
          <div className="row g-4 align-items-center">
            <div className="col-md-4 col-lg-3">
              <VisualFrame kind={prize.visual} bundle={bundleKinds(prize)} title={prize.name} slug={prize.slug} />
            </div>
            <div className="col-md-8 col-lg-9">
              <h2><SplitText text="Monthly lucky draw" /></h2>
              <p className="lead mt-2">This month’s prize: the {prize.name}. Every RM 20 you spend as a member gives you one entry.</p>
              <p className="small text-muted-2 mb-2">Draw on {cd.end.toLocaleDateString('en-MY', { weekday: 'long', day: 'numeric', month: 'long' })}. Time left:</p>
              <div className="countdown d-flex gap-2 mb-4" role="timer" aria-label={`${cd.d} days, ${cd.h} hours and ${cd.m} minutes left`}>
                {[
                  [cd.d, 'days'],
                  [cd.h, 'hours'],
                  [cd.m, 'min'],
                ].map(([v, l]) => (
                  <div key={l} className="cd-cell" aria-hidden>
                    <span className="tabular">{String(v).padStart(2, '0')}</span>
                    <span className="small text-muted-2">{l}</span>
                  </div>
                ))}
              </div>
              <div className="d-flex flex-wrap gap-3 align-items-center">
                <Btn to={user ? '/shop' : '/login'}>{user ? 'Shop to earn entries' : 'Join to enter'}</Btn>
                <Link to="/help#terms" className="small">Draw terms & conditions</Link>
              </div>
              <p className="small text-muted-2 mt-3 mb-0">Last month’s winners: Nur A. (Perlis), Daniel L. (Selangor), Kavitha R. (Penang). Sample names.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section-sm container-wide">
        <div className="row g-4">
          <div className="col-lg-4"><h2>Questions</h2></div>
          <div className="col-lg-8">
            <Accordion flush>
              <Accordion.Item eventKey="0">
                <Accordion.Header>Do points expire?</Accordion.Header>
                <Accordion.Body>Points last 12 months from the day you earn them. We email you 30 days before any expire.</Accordion.Body>
              </Accordion.Item>
              <Accordion.Item eventKey="1">
                <Accordion.Header>Can I earn points on bundles?</Accordion.Header>
                <Accordion.Body>Yes. Bundles earn points on the price you pay, and this month they earn double.</Accordion.Body>
              </Accordion.Item>
              <Accordion.Item eventKey="2">
                <Accordion.Header>How is the lucky draw winner picked?</Accordion.Header>
                <Accordion.Body>Entries are drawn at random on the first working day of each month. Winners are contacted by email and announced on this page.</Accordion.Body>
              </Accordion.Item>
            </Accordion>
          </div>
        </div>
      </section>
    </>
  );
}
