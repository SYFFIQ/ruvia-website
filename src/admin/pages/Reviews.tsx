// 6. Reviews: shoppers write them; staff approve, hide, reply or delete spam.
import { useState } from 'react';
import { Form, Offcanvas } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAdmin } from '../db';
import { can } from '../perms';
import type { Review, ReviewStatus } from '../types';
import { Button, Chip, DataTable, EmptyState, Facts, PageHeader, fmtDate, useConfirm, type BulkAction, type Column, type RowAction } from '../ui';

const Stars = ({ n }: { n: number }) => (
  <span className="adm-stars" aria-label={`${n} out of 5`}>
    {'★'.repeat(n)}<span className="text-muted-2">{'★'.repeat(5 - n)}</span>
  </span>
);

export default function Reviews() {
  const { db, me, change, remove, toast } = useAdmin();
  const confirm = useConfirm();
  const [openId, setOpenId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const canU = can(me?.role, 'reviews', 'U');
  const canD = can(me?.role, 'reviews', 'D');
  const product = (id: string) => db.products.find((p) => p.id === id)?.name ?? 'Removed product';
  const person = (id: string) => db.customers.find((c) => c.id === id)?.name ?? 'Unknown';
  const open = db.reviews.find((r) => r.id === openId) ?? null;

  const setStatus = (rows: Review[], status: ReviewStatus) => {
    const ids = rows.map((r) => r.id);
    change((d) => ({ ...d, reviews: d.reviews.map((r) => (ids.includes(r.id) ? { ...r, status } : r)) }), { action: 'Updated', entity: 'Review', entityId: ids.join(', '), summary: `${ids.length} review${ids.length > 1 ? 's' : ''} ${status.toLowerCase()}` });
    toast(rows.length === 1 ? `Review ${status.toLowerCase()}` : `${rows.length} reviews ${status.toLowerCase()}`);
  };
  const del = async (rows: Review[]) => {
    const ok = await confirm({
      title: rows.length === 1 ? 'Delete this review?' : `Delete ${rows.length} reviews?`,
      body: <p className="mb-0">Use this for spam or abuse. For a review you just don’t want on the shop, choose Hide instead.</p>,
      confirm: 'Delete',
      danger: true,
    });
    if (!ok) return;
    rows.forEach((r) => remove('reviews', r.id, `${person(r.customerId)} on ${product(r.productId)}`));
    if (rows.some((r) => r.id === openId)) setOpenId(null);
  };
  const show = (r: Review) => {
    setOpenId(r.id);
    setReply(r.adminReply);
  };

  const columns: Column<Review>[] = [
    { key: 'text', label: 'Review', render: (r) => <span className="adm-clamp">“{r.text}”</span>, mobile: 'title' },
    { key: 'product', label: 'Product', render: (r) => product(r.productId), sort: (r) => product(r.productId), hideBelow: 'lg' },
    { key: 'rating', label: 'Rating', render: (r) => <Stars n={r.rating} />, sort: (r) => r.rating },
    { key: 'cust', label: 'Customer', render: (r) => person(r.customerId), hideBelow: 'xl' },
    { key: 'date', label: 'Date', render: (r) => <span className="small">{fmtDate(r.createdAt)}</span>, sort: (r) => r.createdAt, hideBelow: 'xl' },
    { key: 'status', label: 'Status', render: (r) => <Chip>{r.status}</Chip>, sort: (r) => r.status },
  ];
  const actions: RowAction<Review>[] = [
    { label: 'View and reply', icon: 'eye', inline: true, run: show },
    { label: 'Approve', icon: 'check', inline: true, run: (r) => setStatus([r], 'Approved'), show: (r) => canU && r.status !== 'Approved' },
    { label: 'Hide', icon: 'eye', run: (r) => setStatus([r], 'Hidden'), show: (r) => canU && r.status !== 'Hidden' },
    { label: 'Delete', icon: 'trash', danger: true, run: (r) => void del([r]), show: () => canD },
  ];
  const bulk: BulkAction<Review>[] = [
    ...(canU ? [{ label: 'Approve', icon: 'check' as const, run: (r: Review[]) => setStatus(r, 'Approved') }, { label: 'Hide', icon: 'eye' as const, run: (r: Review[]) => setStatus(r, 'Hidden') }] : []),
    ...(canD ? [{ label: 'Delete', icon: 'trash' as const, danger: true, run: (r: Review[]) => del(r) }] : []),
  ];

  return (
    <>
      <PageHeader title="Reviews" count={db.reviews.length} sub="Sample reviews. New reviews wait here until someone approves them." />
      <DataTable
        rows={db.reviews}
        columns={columns}
        rowId={(r) => r.id}
        noun={['review', 'reviews']}
        search={{ placeholder: 'Search review text, product or customer', text: (r) => `${r.text} ${product(r.productId)} ${person(r.customerId)}` }}
        filters={[
          { key: 'status', label: 'Status', options: ['Pending', 'Approved', 'Hidden'].map((s) => ({ value: s, label: s })), test: (r, v) => r.status === v },
          { key: 'rating', label: 'Rating', options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} stars` })), test: (r, v) => r.rating === Number(v) },
        ]}
        actions={actions}
        bulk={bulk}
        csv={(r) => ({ Product: product(r.productId), Customer: person(r.customerId), Rating: r.rating, Review: r.text, Status: r.status, Reply: r.adminReply, Date: fmtDate(r.createdAt) })}
        defaultSort={{ key: 'date', dir: 'desc' }}
        empty={<EmptyState icon="star" title="No reviews yet" text="Reviews from shoppers show here." />}
      />
      <Offcanvas show={!!open} onHide={() => setOpenId(null)} placement="end" aria-labelledby="rev-title">
        {open && (
          <>
            <Offcanvas.Header closeButton><Offcanvas.Title id="rev-title" className="h5">Review of {product(open.productId)}</Offcanvas.Title></Offcanvas.Header>
            <Offcanvas.Body>
              <p className="fs-5 mb-2"><Stars n={open.rating} /></p>
              <blockquote className="mb-3">“{open.text}”</blockquote>
              <Facts items={[
                ['Customer', can(me?.role, 'customers') ? <Link key="c" to={`/admin/customers/${open.customerId}`}>{person(open.customerId)}</Link> : person(open.customerId)],
                ['Product', <Link key="p" to={`/admin/products/${open.productId}`}>{product(open.productId)}</Link>],
                ['Date', fmtDate(open.createdAt)],
                ['Status', <Chip key="s">{open.status}</Chip>],
              ]} />
              {canU ? (
                <Form
                  noValidate
                  className="mt-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    change((d) => ({ ...d, reviews: d.reviews.map((r) => (r.id === open.id ? { ...r, adminReply: reply.trim() } : r)) }), { action: 'Updated', entity: 'Review', entityId: open.id, summary: reply.trim() ? 'Reply saved' : 'Reply removed' });
                    toast(reply.trim() ? 'Reply saved' : 'Reply removed');
                  }}
                >
                  <Form.Group controlId="reply" className="mb-3">
                    <Form.Label>Reply from Ruvia</Form.Label>
                    <Form.Control as="textarea" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} />
                    <Form.Text className="text-muted-2">Shown under the review on the product page.</Form.Text>
                  </Form.Group>
                  <div className="d-flex flex-wrap gap-2">
                    <Button type="submit" variant="outline-dark">Save reply</Button>
                    {open.status !== 'Approved' && <Button onClick={() => setStatus([open], 'Approved')}>Approve</Button>}
                    {open.status !== 'Hidden' && <Button variant="outline-dark" onClick={() => setStatus([open], 'Hidden')}>Hide</Button>}
                    {canD && <Button variant="outline-danger" onClick={() => void del([open])}>Delete</Button>}
                  </div>
                </Form>
              ) : open.adminReply && <p className="mt-3"><span className="small text-muted-2 d-block">Reply from Ruvia</span>{open.adminReply}</p>}
            </Offcanvas.Body>
          </>
        )}
      </Offcanvas>
    </>
  );
}
