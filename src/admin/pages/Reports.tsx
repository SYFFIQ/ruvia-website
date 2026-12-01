// Reports (read only): sales by day, product and category; voucher performance; CSV export.

import { BarList, TrendChart } from '../charts';
import { useAdmin } from '../db';
import { Icon } from '../icons';
import { ChartTable, RangePicker, useRange } from '../RangePicker';
import { byCategory, byProduct, daily, kpis, voucherUse } from '../stats';
import { Button, Card, EmptyState, PageHeader, downloadCsv, rm } from '../ui';

export default function Reports() {
  const { db } = useAdmin();
  const { range } = useRange();
  const k = kpis(db, range).now;
  const days = daily(db, range);
  const products = byProduct(db, range);
  const cats = byCategory(db, range);
  const vouchers = voucherUse(db, range);
  const none = k.orders === 0;
  const exp = (label: string, run: () => void) => (
    <Button variant="outline-dark" size="sm" onClick={run} disabled={none}><Icon name="download" size={16} /> {label}</Button>
  );

  return (
    <>
      <PageHeader title="Reports" sub={`Sales for ${range.label}: ${rm(k.revenue)} from ${k.orders} orders. Cancelled orders are left out.`} />
      <RangePicker />
      {none ? (
        <Card><EmptyState icon="chart" title="No sales in this period" text="Pick a longer date range." /></Card>
      ) : (
        <>
          <Card title="Sales by day" action={exp('CSV', () => downloadCsv('sales-by-day', days.map((d) => ({ Day: d.day, 'Revenue (RM)': d.value.toFixed(2) }))))} className="mb-4">
            <TrendChart data={days} height={300} label={`Revenue per day for ${range.label}. Total ${rm(k.revenue)}.`} />
            <ChartTable rows={days.map((d) => ({ name: d.day, value: d.value }))} head={['Day', 'Revenue']} />
          </Card>
          <div className="adm-grid adm-grid-2">
            <Card title="Sales by product" action={exp('CSV', () => downloadCsv('sales-by-product', products.map((p) => ({ Product: p.name, Units: p.units, 'Revenue (RM)': p.revenue.toFixed(2) }))))}>
              <BarList data={products.slice(0, 10).map((p) => ({ name: p.name, value: Math.round(p.revenue * 100) / 100 }))} label="Revenue by product, top 10" />
              <ChartTable rows={products.map((p) => ({ name: `${p.name} (${p.units} units)`, value: p.revenue }))} head={['Product', 'Revenue']} />
            </Card>
            <Card title="Sales by category" action={exp('CSV', () => downloadCsv('sales-by-category', cats.map((c) => ({ Category: c.name, 'Revenue (RM)': c.value.toFixed(2) }))))}>
              <BarList data={cats} label={`Revenue by category: ${cats.map((c) => `${c.name} ${rm(c.value)}`).join(', ')}`} />
              <ChartTable rows={cats} head={['Category', 'Revenue']} />
            </Card>
          </div>
          <Card title="Voucher performance" action={exp('CSV', () => downloadCsv('voucher-performance', vouchers.map((v) => ({ Code: v.code, Orders: v.orders, 'Discount given (RM)': v.discount.toFixed(2), 'Order revenue (RM)': v.revenue.toFixed(2) }))))} bodyClass="p-0">
            <div className="table-responsive">
              <table className="table align-middle adm-table mb-0">
                <thead><tr><th scope="col">Code</th><th scope="col" className="text-end">Orders</th><th scope="col" className="text-end">Discount given</th><th scope="col" className="text-end">Order revenue</th></tr></thead>
                <tbody>
                  {vouchers.map((v) => (
                    <tr key={v.code}>
                      <th scope="row" className="fw-semibold"><code>{v.code}</code></th>
                      <td className="text-end tabular">{v.orders}</td>
                      <td className="text-end tabular">{rm(v.discount)}</td>
                      <td className="text-end tabular">{rm(v.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
