// 4. Orders: list, detail with timeline and status moves, manual orders.
// Orders are never deleted; they can only be cancelled, with a reason.
import { useMemo, useState, type FormEvent } from 'react';
import { Form, Modal } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { NotFound } from '../Layout';
import { can } from '../perms';
import { iso, round } from '../seed';
import { voucherState } from '../stats';
import type { DB, FulfilmentStatus, Order, OrderItem } from '../types';
import { Button, Card, Chip, DataTable, EmptyState, Facts, PageHeader, SaveBar, fmtDate, fmtDateTime, rm, useConfirm, useSaving, useUnsavedGuard,
  type BulkAction, type Column, type RowAction, } from '../ui';

const FLOW: FulfilmentStatus[] = ['Pending', 'Paid', 'Packed', 'Shipped', 'Delivered'];
const ALL: FulfilmentStatus[] = [...FLOW, 'Return requested', 'Returned', 'Cancelled'];
const nextStep = (s: FulfilmentStatus) => (FLOW.includes(s) ? FLOW[FLOW.indexOf(s) + 1] : undefined);
const cancellable = (s: FulfilmentStatus) => s === 'Pending' || s === 'Paid' || s === 'Packed';

export const orderCsv = (o: Order, db: DB) => {
  const c = db.customers.find((x) => x.id === o.customerId);
  return {
    Order: o.id, Date: fmtDate(o.createdAt), Customer: c?.name, Email: c?.email, Items: o.items.map((i) => `${i.name} x${i.qty}`).join('; '),
    'Subtotal (RM)': o.subtotal.toFixed(2), 'Discount (RM)': o.discount.toFixed(2), Voucher: o.voucherCode, 'Shipping (RM)': o.shipping.toFixed(2), 'Total (RM)': o.total.toFixed(2),
    Payment: o.paymentStatus, Status: o.fulfilmentStatus, Tracking: o.tracking, Channel: o.channel,
  };
};

/** Moves an order on, with the timeline and activity log updated together. */
function useOrderOps() {
  const { change, me, toast } = useAdmin();
  return {
    patch: (o: Order, patch: Partial<Order>, text: string, silent = false) => {
      change(
        (d) => ({ ...d, orders: d.orders.map((x) => (x.id === o.id ? { ...x, ...patch, timeline: [...x.timeline, { at: iso(Date.now()), text, by: me?.name ?? 'Admin' }] } : x)) }),
        { action: 'Updated', entity: 'Order', entityId: o.id, summary: `${o.id}: ${text}` },
      );
      if (!silent) toast(`${o.id}: ${text}`);
    },
  };
}

export function Orders() {
  const { db, me } = useAdmin();
  const ops = useOrderOps();
  const confirm = useConfirm();
  const canC = can(me?.role, 'orders', 'C');
  const canU = can(me?.role, 'orders', 'U');
  const cust = (id: string) => db.customers.find((c) => c.id === id);
  const DAY = 86_400_000;

  const advance = async (rows: Order[]) => {
    const movable = rows.filter((o) => nextStep(o.fulfilmentStatus) && nextStep(o.fulfilmentStatus) !== 'Shipped');
    const skipped = rows.length - movable.length;
    if (!movable.length) {
      await confirm({ title: 'Nothing to move on', body: <p className="mb-0">These orders are shipped, finished or need a tracking number first. Open an order to mark it Shipped.</p>, confirm: 'OK' });
      return;
    }
    const ok = await confirm({
      title: `Move ${movable.length} orders to their next step?`,
      body: <p className="mb-0">Pending → Paid → Packed. {skipped > 0 && `${skipped} orders are skipped because they need a tracking number or are finished.`}</p>,
      confirm: 'Move on',
    });
    if (ok) movable.forEach((o) => ops.patch(o, { fulfilmentStatus: nextStep(o.fulfilmentStatus)!, paymentStatus: 'Paid' }, `Marked ${nextStep(o.fulfilmentStatus)}`, true));
  };

  const columns: Column<Order>[] = [
    { key: 'id', label: 'Order', render: (o) => <span className="tabular">{o.id}</span>, sort: (o) => o.id, mobile: 'title' },
    { key: 'date', label: 'Date', render: (o) => <span className="small">{fmtDate(o.createdAt)}</span>, sort: (o) => o.createdAt },
    { key: 'cust', label: 'Customer', render: (o) => cust(o.customerId)?.name ?? '—', sort: (o) => cust(o.customerId)?.name ?? '' },
    { key: 'items', label: 'Items', align: 'end', render: (o) => <span className="tabular">{o.items.reduce((n, i) => n + i.qty, 0)}</span>, hideBelow: 'xl' },
    { key: 'total', label: 'Total', align: 'end', render: (o) => <span className="tabular">{rm(o.total)}</span>, sort: (o) => o.total },
    { key: 'pay', label: 'Payment', render: (o) => <Chip>{o.paymentStatus}</Chip>, sort: (o) => o.paymentStatus, hideBelow: 'lg' },
    { key: 'status', label: 'Fulfilment', render: (o) => <Chip>{o.fulfilmentStatus}</Chip>, sort: (o) => ALL.indexOf(o.fulfilmentStatus) },
    { key: 'src', label: 'Source', render: (o) => <span className="small text-muted-2">{o.source === 'shop' ? 'From shop' : o.source === 'admin' ? `${o.channel} (admin)` : 'Sample'}</span>, hideBelow: 'xl' },
  ];
  const actions: RowAction<Order>[] = [
    { label: 'View', icon: 'eye', inline: true, to: (o) => `/admin/orders/${o.id}` },
    { label: 'Mark Paid', icon: 'check', run: (o) => ops.patch(o, { fulfilmentStatus: 'Paid', paymentStatus: 'Paid' }, 'Marked Paid'), show: (o) => canU && o.fulfilmentStatus === 'Pending' },
    { label: 'Mark Packed', icon: 'box', run: (o) => ops.patch(o, { fulfilmentStatus: 'Packed' }, 'Marked Packed'), show: (o) => canU && o.fulfilmentStatus === 'Paid' },
    { label: 'Add tracking and ship', icon: 'truck', to: (o) => `/admin/orders/${o.id}`, show: (o) => canU && o.fulfilmentStatus === 'Packed' },
  ];
  const bulk: BulkAction<Order>[] = canU ? [{ label: 'Move to next step', icon: 'arrowDown', run: advance }] : [];

  return (
    <>
      <PageHeader title="Orders" count={db.orders.length} sub="Orders placed on the shop show up here, marked “From shop”." actions={canC && <Link to="/admin/orders/new" className="btn btn-primary"><Icon name="plus" size={18} /> Manual order</Link>} />
      <DataTable
        rows={db.orders}
        columns={columns}
        rowId={(o) => o.id}
        noun={['order', 'orders']}
        search={{ placeholder: 'Search by order number or customer', text: (o) => `${o.id} ${cust(o.customerId)?.name ?? ''} ${cust(o.customerId)?.email ?? ''}` }}
        filters={[
          { key: 'status', label: 'Status', options: [{ value: 'open', label: 'Needs action' }, ...ALL.map((s) => ({ value: s, label: s }))], test: (o, v) => (v === 'open' ? ['Pending', 'Paid', 'Return requested'].includes(o.fulfilmentStatus) : o.fulfilmentStatus === v) },
          { key: 'days', label: 'Date', options: [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }], test: (o, v) => Date.now() - new Date(o.createdAt).getTime() <= Number(v) * DAY },
          { key: 'source', label: 'Source', options: [{ value: 'shop', label: 'From shop' }, { value: 'admin', label: 'Manual' }, { value: 'sample', label: 'Sample' }], test: (o, v) => o.source === v },
        ]}
        actions={actions}
        bulk={bulk}
        csv={(o) => orderCsv(o, db)}
        defaultSort={{ key: 'date', dir: 'desc' }}
        onRowOpen={(o) => `/admin/orders/${o.id}`}
        empty={<EmptyState icon="receipt" title="No orders yet" text="Orders from the shop and manual orders show here." />}
      />
    </>
  );
}

// ───────────────────────────── Detail ─────────────────────────────
export function OrderDetail() {
  const { id } = useParams();
  const { db, me } = useAdmin();
  const ops = useOrderOps();
  const confirm = useConfirm();
  const o = db.orders.find((x) => x.id === id);
  const [tracking, setTracking] = useState(o?.tracking ?? '');
  const [trackErr, setTrackErr] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [cancel, setCancel] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState<string | null>(null);
  if (!o) return <NotFound />;
  const c = db.customers.find((x) => x.id === o.customerId);
  const canU = can(me?.role, 'orders', 'U');
  const next = nextStep(o.fulfilmentStatus);

  const moveOn = () => {
    if (!next) return;
    if (next === 'Shipped') {
      if (!tracking.trim()) return setTrackErr('Enter the tracking number before marking it Shipped.');
      ops.patch(o, { fulfilmentStatus: 'Shipped', tracking: tracking.trim() }, `Marked Shipped (tracking ${tracking.trim()})`);
      return setTrackErr(null);
    }
    ops.patch(o, { fulfilmentStatus: next, paymentStatus: next === 'Paid' ? 'Paid' : o.paymentStatus }, `Marked ${next}`);
  };
  const refund = async () => {
    const ok = await confirm({
      title: `Refund ${rm(o.total)}?`,
      body: <p className="mb-0">The order is marked Returned and Refunded. Payments run in test mode; refund a Stripe test payment in the Stripe Dashboard.</p>,
      confirm: 'Mark refunded',
      danger: true,
    });
    if (ok) ops.patch(o, { fulfilmentStatus: 'Returned', paymentStatus: 'Refunded' }, `Refunded ${rm(o.total)} (mock)`);
  };

  return (
    <>
      <PageHeader
        back={{ to: '/admin/orders', label: 'Orders' }}
        title={`Order ${o.id}`}
        sub={<>{fmtDateTime(o.createdAt)} · <Chip>{o.fulfilmentStatus}</Chip> <Chip>{o.paymentStatus}</Chip> {o.source === 'shop' && <span className="small ms-1">From shop</span>}</>}
        actions={canU && (
          <>
            {next && next !== 'Shipped' && <Button onClick={moveOn}><Icon name="check" size={18} /> Mark {next}</Button>}
            {o.fulfilmentStatus === 'Delivered' && <Button variant="outline-dark" onClick={() => ops.patch(o, { fulfilmentStatus: 'Return requested' }, 'Return requested (logged by staff)')}>Log return request</Button>}
            {o.fulfilmentStatus === 'Return requested' && <Button variant="outline-danger" onClick={refund}>Refund and close</Button>}
            {cancellable(o.fulfilmentStatus) && <Button variant="outline-danger" onClick={() => setCancel(true)}>Cancel order</Button>}
          </>
        )}
      />
      <div className="adm-grid adm-grid-2-1">
        <div>
          <Card title="Items" bodyClass="p-0">
            <div className="table-responsive">
              <table className="table align-middle adm-table mb-0">
                <thead><tr><th scope="col">Product</th><th scope="col" className="text-end">Qty</th><th scope="col" className="text-end">Price</th><th scope="col" className="text-end">Line total</th></tr></thead>
                <tbody>
                  {o.items.map((i) => (
                    <tr key={i.productId + i.name}>
                      <th scope="row" className="fw-normal">{db.products.some((p) => p.id === i.productId) ? <Link to={`/admin/products/${i.productId}`}>{i.name}</Link> : i.name}</th>
                      <td className="text-end tabular">{i.qty}</td>
                      <td className="text-end tabular">{rm(i.unitPrice)}</td>
                      <td className="text-end tabular">{rm(i.qty * i.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="adm-totals">
                  <tr><td colSpan={3}>Subtotal</td><td className="text-end tabular">{rm(o.subtotal)}</td></tr>
                  {o.discount > 0 && <tr><td colSpan={3}>Discount{o.voucherCode && <> (<code>{o.voucherCode}</code>)</>}</td><td className="text-end tabular">−{rm(o.discount)}</td></tr>}
                  <tr><td colSpan={3}>Shipping</td><td className="text-end tabular">{o.shipping ? rm(o.shipping) : 'Free'}</td></tr>
                  {o.sst > 0 && <tr><td colSpan={3}>SST</td><td className="text-end tabular">{rm(o.sst)}</td></tr>}
                  <tr className="fw-semibold"><td colSpan={3}>Total</td><td className="text-end tabular">{rm(o.total)}</td></tr>
                </tfoot>
              </table>
            </div>
          </Card>
          <Card title="Timeline" className="mt-4">
            <ul className="adm-timeline list-unstyled mb-0">
              {[...o.timeline].reverse().map((t, i) => (
                <li key={i}>
                  <span className="small text-muted-2">{fmtDateTime(t.at)} · {t.by}</span>
                  <span>{t.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div>
          <Card title="Customer">
            {c ? (
              <Facts items={[
                ['Name', can(me?.role, 'customers') ? <Link key="c" to={`/admin/customers/${c.id}`}>{c.name}</Link> : c.name],
                ['Email', c.email],
                ['Phone', o.shipTo?.phone || c.phone || '—'],
                // Shop orders carry the address given at checkout; older ones use the customer's first address.
                ['Deliver to', o.shipTo ? `${o.shipTo.name}, ${o.shipTo.address}` : c.addresses[0]?.line ?? '—'],
                ...(o.delivery ? [['Delivery', o.delivery === 'express' ? 'Express' : 'Standard'] as [string, string]] : []),
                ...(o.paymentMethod ? [['Payment', `${o.paymentMethod} (${o.paymentStatus.toLowerCase()})`] as [string, string]] : []),
              ]} />
            ) : <p className="mb-0 text-muted-2">Customer record removed.</p>}
          </Card>
          <Card title="Shipping" className="mt-4">
            {o.fulfilmentStatus === 'Packed' && canU ? (
              <Form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); moveOn(); }}>
                <Form.Group controlId="tracking" className="mb-3">
                  <Form.Label>Tracking number<span className="text-action" aria-hidden> *</span></Form.Label>
                  <Form.Control value={tracking} onChange={(e) => setTracking(e.target.value)} isInvalid={!!trackErr} aria-describedby={trackErr ? 'tracking-err' : undefined} placeholder="e.g. MY12345678" />
                  {trackErr && <Form.Control.Feedback type="invalid" id="tracking-err">{trackErr}</Form.Control.Feedback>}
                </Form.Group>
                <Button type="submit"><Icon name="truck" size={18} /> Mark Shipped</Button>
              </Form>
            ) : (
              <Facts items={[['Channel', o.channel], ['Tracking', o.tracking ? <code key="t">{o.tracking}</code> : 'Not shipped yet'], ...(o.cancelReason ? [['Cancel reason', o.cancelReason] as [string, string]] : [])]} />
            )}
          </Card>
          <Card title="Internal notes" className="mt-4">
            {o.notes && <p className="small" style={{ whiteSpace: 'pre-line' }}>{o.notes}</p>}
            {canU && (
              <Form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); if (!note.trim()) return; ops.patch(o, { notes: [o.notes, note.trim()].filter(Boolean).join('\n') }, 'Note added'); setNote(''); }}>
                <Form.Group controlId="note" className="mb-2">
                  <Form.Label className="visually-hidden">Add a note</Form.Label>
                  <Form.Control as="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only staff see this" />
                </Form.Group>
                <Button type="submit" size="sm" variant="outline-dark" disabled={!note.trim()}>Add note</Button>
              </Form>
            )}
          </Card>
        </div>
      </div>
      <Modal show={cancel} onHide={() => setCancel(false)} centered fullscreen="sm-down">
        <Form noValidate onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!reason.trim()) return setReasonErr('Say why the order is cancelled.');
          ops.patch(o, { fulfilmentStatus: 'Cancelled', cancelReason: reason.trim(), paymentStatus: o.paymentStatus === 'Paid' ? 'Refunded' : o.paymentStatus }, `Cancelled: ${reason.trim()}`);
          setCancel(false);
        }}>
          <Modal.Header closeButton><Modal.Title className="h5">Cancel order {o.id}?</Modal.Title></Modal.Header>
          <Modal.Body>
            <p>Orders are never deleted. A cancelled order stays in the list{o.paymentStatus === 'Paid' ? ' and is marked Refunded (refund a Stripe test payment in the Stripe Dashboard)' : ''}.</p>
            <Form.Group controlId="cancel-reason">
              <Form.Label>Reason<span className="text-action" aria-hidden> *</span></Form.Label>
              <Form.Control as="textarea" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} isInvalid={!!reasonErr} aria-describedby={reasonErr ? 'reason-err' : undefined} />
              {reasonErr && <Form.Control.Feedback type="invalid" id="reason-err">{reasonErr}</Form.Control.Feedback>}
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-dark" onClick={() => setCancel(false)}>Keep order</Button>
            <Button type="submit" variant="danger">Cancel order</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}

// ───────────────────────────── Manual order ─────────────────────────────
export function OrderNew() {
  const { db, me, change, toast } = useAdmin();
  const nav = useNavigate();
  const { saving, run } = useSaving();
  const live = db.products.filter((p) => p.status === 'Active');
  const [customerId, setCustomerId] = useState('');
  const [lines, setLines] = useState<{ productId: string; qty: number }[]>([{ productId: '', qty: 1 }]);
  const [voucher, setVoucher] = useState('');
  const [delivery, setDelivery] = useState<'standard' | 'express' | 'pickup'>('standard');
  const [channel, setChannel] = useState<'Phone' | 'Walk-in'>('Phone');
  const [paid, setPaid] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const s = db.settings;
  const dirty = !!customerId || lines.some((l) => l.productId);
  useUnsavedGuard(dirty && !saving);

  const items: OrderItem[] = lines.filter((l) => l.productId).map((l) => {
    const p = db.products.find((x) => x.id === l.productId)!;
    return { productId: p.id, name: p.name, qty: l.qty, unitPrice: p.salePrice ?? p.price };
  });
  const totals = useMemo(() => {
    const subtotal = round(items.reduce((n, i) => n + i.qty * i.unitPrice, 0));
    const v = db.vouchers.find((x) => x.code === voucher);
    let discount = 0;
    let freeShip = false;
    if (v && subtotal >= v.minSpend) {
      if (v.type === 'Percent') discount = round(subtotal * (v.value / 100));
      else if (v.type === 'Fixed') discount = Math.min(subtotal, v.value);
      else freeShip = true;
    }
    const after = subtotal - discount;
    const shipping = delivery === 'pickup' || freeShip || !items.length ? 0 : delivery === 'express' ? s.shippingExpress : after >= s.freeShippingThreshold ? 0 : s.shippingStandard;
    const sst = round(after * (s.sstRate / 100));
    return { subtotal, discount, shipping, sst, total: round(after + shipping + sst), minMissed: v && subtotal < v.minSpend ? v.minSpend : 0 };
  }, [items, voucher, delivery, db.vouchers, s]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!customerId) er.customer = 'Choose a customer.';
    if (!items.length) er.items = 'Add at least one product.';
    lines.forEach((l, i) => {
      const inv = db.inventory.find((x) => x.productId === l.productId);
      if (l.productId && inv && inv.onHand < l.qty) er[`qty${i}`] = `Only ${inv.onHand} in stock.`;
      if (l.productId && (!Number.isInteger(l.qty) || l.qty < 1)) er[`qty${i}`] = 'Use 1 or more.';
    });
    setErrors(er);
    if (Object.keys(er).length) return document.getElementById(er.customer ? 'mo-customer' : 'mo-product-0')?.focus();
    run(() => {
      const id = `RV-${Math.floor(300000 + Math.random() * 600000)}`;
      const at = iso(Date.now());
      const order: Order = {
        id, customerId, items, subtotal: totals.subtotal, discount: totals.discount, voucherCode: totals.discount || (voucher && db.vouchers.find((v) => v.code === voucher)?.type === 'Free shipping') ? voucher || undefined : undefined,
        shipping: totals.shipping, sst: totals.sst, total: totals.total, paymentStatus: paid ? 'Paid' : 'Unpaid', fulfilmentStatus: paid ? 'Paid' : 'Pending',
        notes: delivery === 'pickup' ? 'Collect in store.' : `${delivery === 'express' ? 'Express' : 'Standard'} delivery.`, channel, source: 'admin',
        timeline: [{ at, text: `Manual ${channel.toLowerCase()} order created`, by: me!.name }], createdAt: at,
      };
      change((d) => ({
        ...d,
        orders: [order, ...d.orders],
        vouchers: d.vouchers.map((v) => (v.code === order.voucherCode ? { ...v, used: v.used + 1 } : v)),
        inventory: d.inventory.map((inv) => {
          const it = items.find((i) => i.productId === inv.productId);
          return it ? { ...inv, onHand: inv.onHand - it.qty, adjustments: [{ id: uid('adj'), type: 'Sale' as const, qty: -it.qty, note: `Order ${id}`, by: me!.id, at }, ...inv.adjustments] } : inv;
        }),
        customers: d.customers.map((c) => (c.id === customerId ? { ...c, rewardsPoints: c.rewardsPoints + Math.floor(totals.subtotal - totals.discount) } : c)),
      }), { action: 'Created', entity: 'Order', entityId: id, summary: `${id}: manual ${channel.toLowerCase()} order, ${rm(totals.total)}` });
      toast(`Order ${id} created`);
      setLines([]);
      setCustomerId('');
      window.setTimeout(() => nav(`/admin/orders/${id}`));
    });
  };

  return (
    <>
      <PageHeader back={{ to: '/admin/orders', label: 'Orders' }} title="Manual order" sub="For phone and walk-in sales. Stock and rewards points update when you save." />
      <Form noValidate onSubmit={submit} className="adm-form">
        <div className="adm-grid adm-grid-2-1">
          <div>
            <Card title="Customer">
              <Form.Group controlId="mo-customer">
                <Form.Label>Customer<span className="text-action" aria-hidden> *</span></Form.Label>
                <Form.Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} isInvalid={!!errors.customer} aria-describedby={errors.customer ? 'mo-customer-err' : undefined}>
                  <option value="">Choose a customer</option>
                  {[...db.customers].filter((c) => c.status === 'Active').sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.email}</option>)}
                </Form.Select>
                {errors.customer && <Form.Control.Feedback type="invalid" id="mo-customer-err">{errors.customer}</Form.Control.Feedback>}
                <Form.Text className="text-muted-2">New customer? <Link to="/admin/customers?new=1">Add them first</Link>.</Form.Text>
              </Form.Group>
            </Card>
            <Card title="Products" className="mt-4">
              {errors.items && <p className="small text-action" role="alert">{errors.items}</p>}
              {lines.map((l, i) => (
                <div key={i} className="row g-2 align-items-end mb-2">
                  <Form.Group className="col-12 col-sm" controlId={`mo-product-${i}`}>
                    <Form.Label className={i ? 'visually-hidden' : ''}>Product</Form.Label>
                    <Form.Select value={l.productId} onChange={(e) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, productId: e.target.value } : x)))}>
                      <option value="">Choose a product</option>
                      {live.map((p) => <option key={p.id} value={p.id}>{p.name} · {rm(p.salePrice ?? p.price)}</option>)}
                    </Form.Select>
                  </Form.Group>
                  <Form.Group className="col-6 col-sm-3" controlId={`mo-qty-${i}`}>
                    <Form.Label className={i ? 'visually-hidden' : ''}>Quantity</Form.Label>
                    <Form.Control type="number" min={1} step={1} value={l.qty} isInvalid={!!errors[`qty${i}`]} onChange={(e) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, qty: Number(e.target.value) } : x)))} />
                    {errors[`qty${i}`] && <Form.Control.Feedback type="invalid">{errors[`qty${i}`]}</Form.Control.Feedback>}
                  </Form.Group>
                  <div className="col-auto">
                    <button type="button" className="btn btn-icon" aria-label={`Remove line ${i + 1}`} onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} disabled={lines.length === 1}><Icon name="trash" size={18} /></button>
                  </div>
                </div>
              ))}
              <Button variant="outline-dark" size="sm" className="mt-2" onClick={() => setLines((ls) => [...ls, { productId: '', qty: 1 }])}><Icon name="plus" size={16} /> Add a product</Button>
            </Card>
          </div>
          <div>
            <Card title="Details">
              <Form.Group controlId="mo-channel" className="mb-3">
                <Form.Label>Channel</Form.Label>
                <Form.Select value={channel} onChange={(e) => setChannel(e.target.value as 'Phone' | 'Walk-in')}>
                  <option>Phone</option><option>Walk-in</option>
                </Form.Select>
              </Form.Group>
              <Form.Group controlId="mo-delivery" className="mb-3">
                <Form.Label>Delivery</Form.Label>
                <Form.Select value={delivery} onChange={(e) => setDelivery(e.target.value as typeof delivery)}>
                  <option value="standard">Standard ({rm(s.shippingStandard)}, free over {rm(s.freeShippingThreshold)})</option>
                  <option value="express">Express ({rm(s.shippingExpress)})</option>
                  <option value="pickup">Collect in store (free)</option>
                </Form.Select>
              </Form.Group>
              <Form.Group controlId="mo-voucher" className="mb-3">
                <Form.Label>Voucher</Form.Label>
                <Form.Select value={voucher} onChange={(e) => setVoucher(e.target.value)}>
                  <option value="">No voucher</option>
                  {db.vouchers.filter((v) => voucherState(v) === 'Active').map((v) => <option key={v.code} value={v.code}>{v.code}</option>)}
                </Form.Select>
                {totals.minMissed > 0 && <Form.Text className="text-action">Needs a subtotal of {rm(totals.minMissed)}.</Form.Text>}
              </Form.Group>
              <Form.Check type="switch" id="mo-paid" label="Paid already (cash or bank transfer)" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
            </Card>
            <Card title="Total" className="mt-4">
              <Facts items={[
                ['Subtotal', rm(totals.subtotal)],
                ['Discount', totals.discount ? `−${rm(totals.discount)}` : '—'],
                ['Shipping', totals.shipping ? rm(totals.shipping) : 'Free'],
                ...(s.sstRate ? [[`SST ${s.sstRate}%`, rm(totals.sst)] as [string, string]] : []),
                ['Total', <strong key="t" className="tabular">{rm(totals.total)}</strong>],
              ]} />
            </Card>
          </div>
        </div>
        <SaveBar saving={saving} dirty={dirty} onCancel={() => nav('/admin/orders')} label="Create order" />
      </Form>
    </>
  );
}
