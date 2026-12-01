// 5. Customers: list, profile with orders and addresses, points with a reason,
// block/unblock. "Delete" (Super Admin) anonymises the person and keeps their orders.
import { useState } from 'react';

import { Link, useParams, useSearchParams } from 'react-router-dom';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { NotFound } from '../Layout';
import { can } from '../perms';
import { iso } from '../seed';
import type { Customer } from '../types';
import { Button, Card, Chip, DataTable, EmptyState, Facts, Field, FormModal, PageHeader, email, fmtDate, req, rm, useConfirm, useForm, useSaving, type Column, type RowAction } from '../ui';

function useCustomerStats() {
  const { db } = useAdmin();
  return (id: string) => {
    const list = db.orders.filter((o) => o.customerId === id && o.fulfilmentStatus !== 'Cancelled');
    return { orders: list.length, spent: list.reduce((n, o) => n + o.total, 0), last: list[0]?.createdAt };
  };
}

function useCustomerOps() {
  const { change, toast } = useAdmin();
  const confirm = useConfirm();
  return {
    block: async (c: Customer) => {
      const blocking = c.status === 'Active';
      const ok = await confirm({
        title: blocking ? `Block ${c.name}?` : `Unblock ${c.name}?`,
        body: <p className="mb-0">{blocking ? 'They can’t sign in or place orders until you unblock them. Their orders stay.' : 'They can sign in and place orders again.'}</p>,
        confirm: blocking ? 'Block customer' : 'Unblock',
        danger: blocking,
      });
      if (!ok) return;
      const status = blocking ? 'Blocked' : 'Active';
      change((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, status } : x)) }), { action: 'Updated', entity: 'Customer', entityId: c.id, summary: `${c.name}: ${status.toLowerCase()}` });
      toast(`${c.name} ${blocking ? 'blocked' : 'unblocked'}`);
    },
    anonymise: async (c: Customer) => {
      const ok = await confirm({
        title: `Delete ${c.name}’s personal data?`,
        body: <p className="mb-0">Their name, email, phone and addresses are removed for good. Their orders stay, linked to “Deleted customer”, so sales figures don’t change. This can’t be undone.</p>,
        confirm: 'Delete personal data',
        danger: true,
      });
      if (!ok) return;
      change((d) => ({ ...d, customers: d.customers.map((x) => (x.id === c.id ? { ...x, name: 'Deleted customer', email: `deleted-${c.id}@example.invalid`, phone: '', addresses: [], status: 'Anonymised', rewardsPoints: 0 } : x)) }), {
        action: 'Deleted', entity: 'Customer', entityId: c.id, summary: `Customer ${c.id} anonymised`,
      });
      toast('Customer anonymised; orders kept');
    },
  };
}

export function Customers() {
  const { db, me } = useAdmin();
  const stats = useCustomerStats();
  const ops = useCustomerOps();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Customer | 'new' | null>(params.get('new') ? 'new' : null);
  const canC = can(me?.role, 'customers', 'C');
  const canU = can(me?.role, 'customers', 'U');
  const canD = can(me?.role, 'customers', 'D');
  const close = () => {
    setEditing(null);
    if (params.get('new')) setParams((p) => { p.delete('new'); return p; }, { replace: true });
  };

  const columns: Column<Customer>[] = [
    { key: 'name', label: 'Name', render: (c) => c.name, sort: (c) => c.name, mobile: 'title' },
    { key: 'email', label: 'Email', render: (c) => <span className="small">{c.email}</span>, sort: (c) => c.email, hideBelow: 'lg' },
    { key: 'orders', label: 'Orders', align: 'end', render: (c) => <span className="tabular">{stats(c.id).orders}</span>, sort: (c) => stats(c.id).orders },
    { key: 'spent', label: 'Total spent', align: 'end', render: (c) => <span className="tabular">{rm(stats(c.id).spent)}</span>, sort: (c) => stats(c.id).spent },
    { key: 'points', label: 'Points', align: 'end', render: (c) => <span className="tabular">{c.rewardsPoints.toLocaleString('en-MY')}</span>, sort: (c) => c.rewardsPoints, hideBelow: 'xl' },
    { key: 'joined', label: 'Joined', render: (c) => <span className="small">{fmtDate(c.joinedAt)}</span>, sort: (c) => c.joinedAt, hideBelow: 'xl' },
    { key: 'status', label: 'Status', render: (c) => <Chip>{c.status}</Chip>, sort: (c) => c.status },
  ];
  const actions: RowAction<Customer>[] = [
    { label: 'View', icon: 'eye', inline: true, to: (c) => `/admin/customers/${c.id}` },
    { label: 'Edit', icon: 'edit', inline: true, run: (c) => setEditing(c), show: (c) => canU && c.status !== 'Anonymised' },
    { label: 'Block', icon: 'lock', run: (c) => void ops.block(c), show: (c) => canU && c.status === 'Active' },
    { label: 'Unblock', icon: 'check', run: (c) => void ops.block(c), show: (c) => canU && c.status === 'Blocked' },
    { label: 'Delete personal data', icon: 'trash', danger: true, run: (c) => void ops.anonymise(c), show: (c) => canD && c.status !== 'Anonymised' },
  ];

  return (
    <>
      <PageHeader title="Customers" count={db.customers.length} actions={canC && <Button onClick={() => setEditing('new')}><Icon name="plus" size={18} /> Add customer</Button>} />
      <DataTable
        rows={db.customers}
        columns={columns}
        rowId={(c) => c.id}
        noun={['customer', 'customers']}
        search={{ placeholder: 'Search by name, email or phone', text: (c) => `${c.name} ${c.email} ${c.phone}` }}
        filters={[{ key: 'status', label: 'Status', options: ['Active', 'Blocked', 'Anonymised'].map((s) => ({ value: s, label: s })), test: (c, v) => c.status === v }]}
        actions={actions}
        csv={(c) => ({ Name: c.name, Email: c.email, Phone: c.phone, Orders: stats(c.id).orders, 'Total spent (RM)': stats(c.id).spent.toFixed(2), Points: c.rewardsPoints, Joined: fmtDate(c.joinedAt), Status: c.status })}
        defaultSort={{ key: 'spent', dir: 'desc' }}
        onRowOpen={(c) => `/admin/customers/${c.id}`}
        empty={<EmptyState icon="users" title="No customers yet" action={canC && <Button size="sm" onClick={() => setEditing('new')}>Add customer</Button>} />}
      />
      {editing && <CustomerForm c={editing === 'new' ? null : editing} onClose={close} />}
    </>
  );
}

type CF = { name: string; email: string; phone: string; address: string };
function CustomerForm({ c, onClose }: { c: Customer | null; onClose: () => void }) {
  const { db, save, toast } = useAdmin();
  const { saving, run } = useSaving();
  const empty: CF = { name: '', email: '', phone: '', address: '' };
  const f = useForm<CF>(c ? { name: c.name, email: c.email, phone: c.phone, address: c.addresses[0]?.line ?? '' } : empty, {
    name: req('a name'),
    email: (v) => email(v) ?? (db.customers.some((x) => x.email.toLowerCase() === String(v).toLowerCase() && x.id !== c?.id) ? 'Another customer uses this email.' : null),
    phone: (v) => (v && !/^[+\d][\d\s-]{6,}$/.test(String(v)) ? 'Enter a phone number like +60 12-345 6789.' : null),
  });
  const submit = (again: boolean) => {
    if (!f.validateAll()) return;
    run(() => {
      const v = f.values;
      const rec: Customer = {
        id: c?.id ?? uid('c'),
        name: v.name.trim(),
        email: v.email.trim(),
        phone: v.phone.trim(),
        addresses: v.address.trim() ? [{ label: c?.addresses[0]?.label ?? 'Home', line: v.address.trim() }, ...(c?.addresses.slice(1) ?? [])] : c?.addresses.slice(1) ?? [],
        rewardsPoints: c?.rewardsPoints ?? 0,
        status: c?.status ?? 'Active',
        joinedAt: c?.joinedAt ?? iso(Date.now()),
      };
      save('customers', rec);
      toast(`${rec.name} saved`);
      if (again) f.reset(empty);
      else onClose();
    });
  };
  return (
    <FormModal show title={c ? `Edit ${c.name}` : 'Add customer'} onHide={onClose} onSubmit={() => submit(false)} saving={saving} addAnother={c ? undefined : () => submit(true)}>
      <Field f={f} name="name" label="Name" required />
      <Field f={f} name="email" label="Email" type="email" required />
      <Field f={f} name="phone" label="Phone" type="tel" />
      <Field f={f} name="address" label="Address" as="textarea" rows={2} />
    </FormModal>
  );
}

export function CustomerDetail() {
  const { id } = useParams();
  const { db, me, change, toast } = useAdmin();
  const stats = useCustomerStats();
  const ops = useCustomerOps();
  const [editing, setEditing] = useState(false);
  const [points, setPoints] = useState(false);
  const c = db.customers.find((x) => x.id === id);
  const pf = useForm<{ delta: number | ''; reason: string }>({ delta: '', reason: '' }, {
    delta: (v) => (v === '' || Number(v) === 0 || !Number.isInteger(Number(v)) ? 'Enter a whole number that isn’t 0.' : c && c.rewardsPoints + Number(v) < 0 ? `Points can’t go below 0 (now ${c.rewardsPoints}).` : null),
    reason: req('a reason'),
  });
  const { saving, run } = useSaving();
  if (!c) return <NotFound />;
  const s = stats(c.id);
  const orders = db.orders.filter((o) => o.customerId === c.id);
  const reviews = db.reviews.filter((r) => r.customerId === c.id);
  const canU = can(me?.role, 'customers', 'U') && c.status !== 'Anonymised';

  return (
    <>
      <PageHeader
        back={{ to: '/admin/customers', label: 'Customers' }}
        title={c.name}
        sub={<><Chip>{c.status}</Chip> <span className="ms-2">Joined {fmtDate(c.joinedAt)}</span></>}
        actions={canU && (
          <>
            <Button onClick={() => setEditing(true)}><Icon name="edit" size={18} /> Edit</Button>
            <Button variant="outline-dark" onClick={() => setPoints(true)}>Adjust points</Button>
            <Button variant={c.status === 'Active' ? 'outline-danger' : 'outline-dark'} onClick={() => void ops.block(c)}>{c.status === 'Active' ? 'Block' : 'Unblock'}</Button>
            {can(me?.role, 'customers', 'D') && <Button variant="outline-danger" onClick={() => void ops.anonymise(c)}><Icon name="trash" size={18} /> Delete personal data</Button>}
          </>
        )}
      />
      <div className="adm-grid adm-grid-1-2">
        <div>
          <Card title="Contact">
            <Facts items={[['Email', c.email], ['Phone', c.phone || '—'], ['Rewards points', c.rewardsPoints.toLocaleString('en-MY')], ['Orders', `${s.orders} · ${rm(s.spent)} spent`], ['Reviews', String(reviews.length)]]} />
          </Card>
          <Card title="Addresses" className="mt-4">
            {c.addresses.length ? (
              <ul className="list-unstyled mb-0">
                {c.addresses.map((a, i) => <li key={i} className="mb-2"><span className="small text-muted-2 d-block">{a.label}</span>{a.line}</li>)}
              </ul>
            ) : <p className="text-muted-2 mb-0">No address saved.</p>}
          </Card>
        </div>
        <Card title={`Order history (${orders.length})`} bodyClass="p-0">
          {orders.length ? (
            <div className="table-responsive">
              <table className="table table-hover align-middle adm-table mb-0">
                <thead><tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col" className="text-end">Total</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <th scope="row" className="fw-normal">{can(me?.role, 'orders') ? <Link to={`/admin/orders/${o.id}`} className="tabular">{o.id}</Link> : o.id}</th>
                      <td className="small">{fmtDate(o.createdAt)}</td>
                      <td className="text-end tabular">{rm(o.total)}</td>
                      <td><Chip>{o.fulfilmentStatus}</Chip></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyState icon="receipt" title="No orders yet" />}
        </Card>
      </div>
      {editing && <CustomerForm c={c} onClose={() => setEditing(false)} />}
      <FormModal
        show={points}
        title={`Adjust points for ${c.name}`}
        onHide={() => setPoints(false)}
        saving={saving}
        onSubmit={() => pf.validateAll() && run(() => {
          const d = Number(pf.values.delta);
          change((db2) => ({ ...db2, customers: db2.customers.map((x) => (x.id === c.id ? { ...x, rewardsPoints: x.rewardsPoints + d } : x)) }), { action: 'Updated', entity: 'Customer', entityId: c.id, summary: `${c.name}: points ${d > 0 ? '+' : ''}${d} (${pf.values.reason.trim()})` });
          toast(`${c.name} now has ${(c.rewardsPoints + d).toLocaleString('en-MY')} points`);
          pf.reset({ delta: '', reason: '' });
          setPoints(false);
        })}
      >
        <p className="small text-muted-2">Now {c.rewardsPoints.toLocaleString('en-MY')} points. Use a minus sign to take points away.</p>
        <Field f={pf} name="delta" label="Change" type="number" step={1} required />
        <Field f={pf} name="reason" label="Reason" required help="Shown in the Activity log." />
      </FormModal>
    </>
  );
}
