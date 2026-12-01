// Dashboard home: how sales are going, what orders need action, what stock is low.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BarList, TrendChart } from '../charts';
import { useAdmin, useAttention } from '../db';
import { Icon, type AdminIcon } from '../icons';
import { can } from '../perms';
import { ChartTable, RangePicker, useRange } from '../RangePicker';
import { byCategory, byProduct, change, daily, kpis } from '../stats';
import { Card, Chip, EmptyState, ErrorState, PageHeader, Skeleton, downloadCsv, fmtDate, rm, useDemoLoad } from '../ui';
import { orderCsv } from './Orders';

function Widget({ children, empty }: { children: ReactNode; empty?: ReactNode }) {
  const { loading, error, retry } = useDemoLoad();
  if (loading) return <Skeleton rows={4} />;
  if (error) return <ErrorState onRetry={retry} what="this widget" />;
  return <>{empty ?? children}</>;
}

function Kpi({ label, value, delta, to }: { label: string; value: string; delta: number | null; to: string }) {
  const up = delta !== null && delta >= 0;
  return (
    <Link to={to} className="adm-kpi">
      <span className="small text-muted-2">{label}</span>
      <span className="adm-kpi-value tabular">{value}</span>
      <span className={`small adm-kpi-delta ${delta === null ? 'text-muted-2' : up ? 'text-success-ink' : 'text-action'}`}>
        {delta === null ? 'No orders in the period before' : (
          <>
            <Icon name={up ? 'arrowUp' : 'arrowDown'} size={14} /> {Math.abs(delta * 100).toFixed(0)}% <span className="text-muted-2">vs the period before</span>
          </>
        )}
      </span>
    </Link>
  );
}

export default function Dashboard() {
  const { db, me } = useAdmin();
  const att = useAttention();
  const { range } = useRange();
  const k = kpis(db, range);
  const trend = daily(db, range);
  const cats = byCategory(db, range);
  const top = byProduct(db, range).slice(0, 5);
  const recent = db.orders.slice(0, 5);
  const custName = (id: string) => db.customers.find((c) => c.id === id)?.name ?? 'Unknown';
  const low = db.inventory
    .map((i) => ({ i, p: db.products.find((p) => p.id === i.productId) }))
    .filter((x) => x.p && x.p.status === 'Active' && x.i.onHand < x.i.reorderLevel)
    .sort((a, b) => a.i.onHand - b.i.onHand);
  const pending = db.reviews.filter((r) => r.status === 'Pending').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const count = (s: string) => db.orders.filter((o) => o.fulfilmentStatus === s).length;
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${me?.name.split(' ')[0]}. Figures for ${range.label}, from sample orders.`}
        actions={
          <>
            {can(me?.role, 'products', 'C') && <Link to="/admin/products/new" className="btn btn-primary"><Icon name="plus" size={18} /> Add product</Link>}
            {can(me?.role, 'vouchers', 'C') && <Link to="/admin/vouchers?new=1" className="btn btn-outline-dark"><Icon name="ticket" size={18} /> Create voucher</Link>}
            {can(me?.role, 'orders') && (
              <button type="button" className="btn btn-outline-dark" onClick={() => downloadCsv('orders', db.orders.map((o) => orderCsv(o, db)))}>
                <Icon name="download" size={18} /> Export orders
              </button>
            )}
          </>
        }
      />
      <RangePicker />

      <div className="adm-grid adm-kpis">
        <Kpi label="Revenue" value={rm(k.now.revenue)} delta={change(k.now.revenue, k.prev.revenue)} to="/admin/reports" />
        <Kpi label="Orders" value={k.now.orders.toLocaleString('en-MY')} delta={change(k.now.orders, k.prev.orders)} to="/admin/orders" />
        <Kpi label="New customers" value={k.now.newCustomers.toLocaleString('en-MY')} delta={change(k.now.newCustomers, k.prev.newCustomers)} to="/admin/customers" />
        <Kpi label="Average order value" value={rm(k.now.aov)} delta={change(k.now.aov, k.prev.aov)} to="/admin/reports" />
      </div>

      <div className="adm-grid adm-grid-2">
        <Card title="Sales trend" action={<Link to="/admin/reports" className="small">Reports</Link>}>
          <Widget empty={k.now.orders === 0 ? <EmptyState icon="chart" title="No sales in this period" text="Pick a longer date range." /> : undefined}>
            <TrendChart data={trend} label={`Revenue per day for ${range.label}. Total ${rm(k.now.revenue)}.`} />
            <ChartTable rows={trend.map((d) => ({ name: d.day, value: d.value }))} head={['Day', 'Revenue']} />
          </Widget>
        </Card>
        <Card title="Sales by category" action={<Link to="/admin/products" className="small">Products</Link>}>
          <Widget empty={k.now.orders === 0 ? <EmptyState icon="chart" title="No sales in this period" /> : undefined}>
            <BarList data={cats} label={`Revenue by category for ${range.label}. ${cats.map((c) => `${c.name} ${rm(c.value)}`).join(', ')}.`} />
            <ChartTable rows={cats} head={['Category', 'Revenue']} />
          </Widget>
        </Card>
      </div>

      <div className="adm-grid adm-grid-3">
        <Card title="Orders to action">
          <Widget>
            <ul className="adm-action-list list-unstyled mb-0">
              {([
                ['Pending', 'Pending', 'clock'],
                ['Paid (to pack)', 'Paid', 'box'],
                ['Shipped', 'Shipped', 'truck'],
                ['Return requested', 'Return requested', 'refresh'],
              ] as [string, string, AdminIcon][]).map(([label, s, icon]) => (
                <li key={s}>
                  <Link to={`/admin/orders?status=${encodeURIComponent(s)}`}>
                    <Icon name={icon} size={18} />
                    <span className="me-auto">{label}</span>
                    <strong className="tabular">{count(s)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          </Widget>
        </Card>
        <Card title="Low-stock alerts" action={<Link to="/admin/inventory?level=low" className="small">Inventory</Link>}>
          <Widget empty={!low.length ? <EmptyState icon="layers" title="Stock is fine" text="No product is under its reorder level." /> : undefined}>
            <ul className="adm-mini-list list-unstyled mb-0">
              {low.map(({ i, p }) => (
                <li key={i.id}>
                  <Link to={`/admin/inventory?q=${encodeURIComponent(p!.name)}`} className="me-auto text-truncate">{p!.name}</Link>
                  <span className="small text-muted-2 tabular">{i.onHand} left / reorder at {i.reorderLevel}</span>
                </li>
              ))}
            </ul>
          </Widget>
        </Card>
        <Card title="Reviews awaiting approval" action={<Link to="/admin/reviews?status=Pending" className="small">Reviews</Link>}>
          <Widget empty={!pending.length ? <EmptyState icon="star" title="No reviews waiting" /> : undefined}>
            <p className="mb-2"><strong className="tabular">{att.reviews}</strong> waiting</p>
            <ul className="adm-mini-list list-unstyled mb-0">
              {pending.slice(0, 3).map((r) => (
                <li key={r.id} className="flex-column align-items-start">
                  <span className="small"><span aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}<span className="text-muted-2">{'★'.repeat(5 - r.rating)}</span></span> · {db.products.find((p) => p.id === r.productId)?.name}</span>
                  <span className="small text-muted-2 text-truncate w-100">“{r.text}”</span>
                </li>
              ))}
            </ul>
          </Widget>
        </Card>
      </div>

      <div className="adm-grid adm-grid-2-1">
        <Card title="Recent orders" action={<Link to="/admin/orders" className="small">All orders</Link>} bodyClass="p-0">
          <Widget>
            <div className="table-responsive">
              <table className="table table-hover align-middle adm-table mb-0">
                <thead>
                  <tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col" className="text-end">Total</th><th scope="col">Status</th><th scope="col" className="d-none d-lg-table-cell">Date</th></tr>
                </thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <th scope="row" className="fw-normal"><Link to={`/admin/orders/${o.id}`} className="adm-row-link tabular">{o.id}</Link></th>
                      <td className="text-truncate" style={{ maxWidth: 160 }}>{custName(o.customerId)}</td>
                      <td className="text-end tabular">{rm(o.total)}</td>
                      <td><Chip>{o.fulfilmentStatus}</Chip></td>
                      <td className="d-none d-lg-table-cell small text-muted-2">{fmtDate(o.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Widget>
        </Card>
        <Card title="Top products" action={<span className="small text-muted-2">by units sold</span>}>
          <Widget empty={!top.length ? <EmptyState icon="box" title="No sales in this period" /> : undefined}>
            <ol className="adm-mini-list adm-ranked mb-0">
              {top.map((t) => (
                <li key={t.id}>
                  <Link to={`/admin/products/${t.id}`} className="me-auto text-truncate">{t.name}</Link>
                  <span className="small tabular">{t.units} sold</span>
                </li>
              ))}
            </ol>
          </Widget>
        </Card>
      </div>
    </>
  );
}
