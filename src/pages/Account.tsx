import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Nav from 'react-bootstrap/Nav';
import Spinner from 'react-bootstrap/Spinner';
import Table from 'react-bootstrap/Table';
import { formatRM } from '../data/products';
import { useCart, useUI } from '../state/store';
import { Btn } from '../components/Btn';
import { MemberCard } from './Membership';
import { IconTruck } from '../components/Icons';
import { api, problem } from '../lib/api';

interface AccountOrder {
  number: string;
  date: string;
  items: { slug: string; name: string; qty: number }[];
  total: number;
  status: string;
  paid: boolean;
  tracking: string | null;
}

const STEPS = ['Ordered', 'Packed', 'Shipped', 'Delivered'];
/** How far along the four steps an order is. */
const STEP_OF: Record<string, number> = { Pending: 0, Paid: 1, Packed: 2, Shipped: 3, Delivered: 4, 'Return requested': 4, Returned: 4 };
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
const itemsText = (o: AccountOrder) => o.items.map((l) => `${l.name}${l.qty > 1 ? ` × ${l.qty}` : ''}`).join(', ');

export default function Account() {
  const { user, signOut, toast, refreshUser } = useUI();
  const { add } = useCart();
  const nav = useNavigate();
  const [tab, setTab] = useState('overview');
  const [orders, setOrders] = useState<AccountOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let live = true;
    void refreshUser();
    api<{ orders: AccountOrder[] }>('/account/orders')
      .then((r) => live && setOrders(r.orders))
      .catch((e) => live && setError(problem(e)));
    return () => {
      live = false;
    };
  }, [user?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) {
    return (
      <section className="page-top container text-center" style={{ minHeight: '70vh', maxWidth: 720 }}>
        <h1>Log in to see your account</h1>
        <p className="lead mx-auto mt-2">Track your orders, see your points and buy again in one tap.</p>
        <div className="d-flex justify-content-center flex-wrap gap-2 mt-4">
          <Btn to="/login" size="lg">Log in or join</Btn>
        </div>
      </section>
    );
  }

  const first = user.name.split(' ')[0];
  const current = orders?.find((o) => o.status !== 'Cancelled' && o.status !== 'Delivered' && o.status !== 'Returned');
  const step = current ? STEP_OF[current.status] ?? 0 : 0;
  const since = new Date(user.joinedAt).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' });
  const go = (id: string) => {
    setTab(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="page-top container-wide pb-5">
      <h1 className="mb-4">Hi, {first}.</h1>
      <div className="row g-4 g-xl-5">
        <aside className="col-lg-3">
          <Nav variant="pills" className="flex-lg-column gap-1 account-nav position-sticky" style={{ top: 'calc(var(--header-h) + var(--announce-h) + 1rem)' }} activeKey={tab} onSelect={(k) => k && go(k)}>
            {[
              ['overview', 'Overview'],
              ['tracking', 'Order tracking'],
              ['history', 'Order history'],
              ['profile', 'Profile & membership'],
            ].map(([k, l]) => (
              <Nav.Item key={k}><Nav.Link eventKey={k} href={`#${k}`}>{l}</Nav.Link></Nav.Item>
            ))}
            <Nav.Item>
              <Nav.Link as="button" className="text-start text-muted-2" onClick={async () => { await signOut(); toast('Logged out.'); nav('/'); }}>Log out</Nav.Link>
            </Nav.Item>
          </Nav>
        </aside>
        <div className="col-lg-9">
          <div id="overview" className="row g-3 mb-4">
            {[
              { k: 'Rewards points', v: user.points.toLocaleString('en-MY'), note: 'A point for every RM 1', hot: true },
              { k: 'Orders', v: orders ? String(orders.filter((o) => o.paid).length) : '–', note: 'Paid orders' },
              { k: 'Member since', v: since, note: 'Ruvia Rewards', small: true },
            ].map((b) => (
              <div key={b.k} className="col-md-4">
                <div className={`panel h-100 ${b.hot ? 'stat-hot' : ''}`}>
                  <div className="small">{b.k}</div>
                  <div className="price mt-1" style={{ fontSize: b.small ? '1.25rem' : '2rem' }}>{b.v}</div>
                  <div className="small">{b.note}</div>
                </div>
              </div>
            ))}
          </div>

          <div id="tracking" className="panel mb-4">
            {!orders && !error && <Spinner animation="border" size="sm" role="status"><span className="visually-hidden">Loading orders</span></Spinner>}
            {error && <p className="text-danger mb-0" role="alert">{error}</p>}
            {orders && !current && (
              <>
                <h2 className="h4">No orders on the way</h2>
                <p className="text-muted-2 mb-0">When you place an order, you can follow it here.</p>
              </>
            )}
            {current && (
              <>
                <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
                  <h2 className="h4 mb-0">Order #{current.number}</h2>
                  <span className="small text-muted-2">{current.paid ? current.status : 'Waiting for payment'}</span>
                </div>
                <p className="small text-muted-2">{itemsText(current)} · {formatRM(current.total)}</p>
                <div className="track-steps mb-3" style={{ ['--steps' as string]: STEPS.length }}>
                  {STEPS.map((s, i) => (
                    <div key={s} className={i < step ? 'done' : ''}>
                      <div className="step-bar"><i style={{ transform: `scaleX(${i < step ? 1 : 0})` }} /></div>
                      <div className="step-label">{s}</div>
                    </div>
                  ))}
                </div>
                {current.tracking && <p className="small mb-0 d-flex align-items-center gap-2"><IconTruck width={18} /> Tracking number <span className="tabular fw-semibold">{current.tracking}</span></p>}
              </>
            )}
          </div>

          <div id="history" className="mb-4">
            <h2 className="h4 mb-3">Order history</h2>
            {orders && orders.length === 0 ? (
              <div className="panel"><p className="mb-0 text-muted-2">No orders yet. <a href="#/shop">Start shopping</a></p></div>
            ) : (
              <div className="panel p-0 overflow-hidden">
                <Table responsive hover className="mb-0 align-middle">
                  <thead>
                    <tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr>
                  </thead>
                  <tbody>
                    {(orders ?? []).map((o) => (
                      <tr key={o.number}>
                        <td className="fw-semibold">#{o.number}</td>
                        <td className="text-nowrap">{fmtDate(o.date)}</td>
                        <td>{itemsText(o)}</td>
                        <td className="text-nowrap">{formatRM(o.total)}</td>
                        <td><span className={`status ${o.status === 'Delivered' ? 'ok' : ''}`}>{o.paid || o.status === 'Cancelled' ? o.status : 'Unpaid'}</span></td>
                        <td className="text-end">
                          <button type="button" className="btn btn-sm btn-ghost text-nowrap" onClick={(e) => o.items.forEach((s, k) => add(s.slug, { from: k === 0 ? e.currentTarget : null, silent: k > 0 }))}>Buy again</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
          </div>

          <div id="profile" className="row g-4 align-items-stretch">
            <div className="col-md-6">
              <MemberCard name={user.name} points={user.points} />
            </div>
            <div className="col-md-6">
              <div className="panel h-100">
                <h2 className="h5">Personal details</h2>
                <p className="mb-1">{user.name}</p>
                <p className="text-muted-2 small mb-3">{user.email}</p>
                <h2 className="h5">Saved address</h2>
                <p className="text-muted-2 small mb-3">{user.address ?? 'No address saved yet. It’s added after your first order.'}</p>
                <h2 className="h5">Membership</h2>
                <p className="text-muted-2 small mb-0">Member since {since}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
