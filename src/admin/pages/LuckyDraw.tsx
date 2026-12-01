// 8. Lucky draw: campaigns, entrants and winners (all sample people).
// Edit before the start; pick or re-draw winners; publish them; delete drafts only.
import { useState } from 'react';
import { Alert, Form, Offcanvas } from 'react-bootstrap';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { can } from '../perms';
import type { DB, LuckyDraw as Draw } from '../types';
import { Button, Chip, DataTable, EmptyState, Facts, Field, FormModal, PageHeader, fmtDate, fromInputDate, req, toInputDate, useConfirm, useForm, useSaving, type Column, type RowAction } from '../ui';

export function drawState(d: Draw, now = Date.now()): Draw['status'] {
  if (d.status === 'Draft') return 'Draft';
  if (new Date(d.startsAt).getTime() > now) return 'Scheduled';
  if (new Date(d.endsAt).getTime() < now) return 'Ended';
  return 'Running';
}

/** Seeded campaigns carry their entrants; new ones count one entry per RM 20 spent in the period. */
function entrantsFor(db: DB, d: Draw) {
  if (d.entrants.length) return d.entrants;
  const m = new Map<string, number>();
  for (const o of db.orders) {
    const t = new Date(o.createdAt).getTime();
    if (o.fulfilmentStatus === 'Cancelled' || t < new Date(d.startsAt).getTime() || t > new Date(d.endsAt).getTime()) continue;
    m.set(o.customerId, (m.get(o.customerId) ?? 0) + o.total);
  }
  return [...m.entries()].map(([customerId, spent]) => ({ customerId, entries: Math.floor(spent / 20) })).filter((e) => e.entries > 0);
}

export default function LuckyDraw() {
  const { db, me, change, remove, toast } = useAdmin();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Draw | 'new' | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const canC = can(me?.role, 'draws', 'C');
  const canU = can(me?.role, 'draws', 'U');
  const canD = can(me?.role, 'draws', 'D');
  const open = db.draws.find((d) => d.id === openId) ?? null;
  const person = (id: string) => db.customers.find((c) => c.id === id)?.name ?? 'Unknown';

  const pick = (d: Draw) => {
    const pool = entrantsFor(db, d).filter((e) => db.customers.find((c) => c.id === e.customerId)?.status === 'Active');
    const tickets = pool.flatMap((e) => Array(e.entries).fill(e.customerId) as string[]);
    const winners: Draw['winners'] = [];
    for (const prize of d.prizes)
      for (let i = 0; i < prize.qty; i++) {
        const left = tickets.filter((t) => !winners.some((w) => w.customerId === t));
        if (!left.length) break;
        winners.push({ customerId: left[Math.floor(Math.random() * left.length)], prize: prize.name });
      }
    change((db2) => ({ ...db2, draws: db2.draws.map((x) => (x.id === d.id ? { ...x, winners, published: false } : x)) }), { action: 'Updated', entity: 'Lucky draw', entityId: d.id, summary: `${d.name}: ${winners.length} winners drawn` });
    toast(winners.length ? `${winners.length} winners drawn` : 'No eligible entrants yet', winners.length ? 'ok' : 'error');
  };
  const publish = async (d: Draw) => {
    const ok = await confirm({ title: 'Publish the winners?', body: <p className="mb-0">They’d appear on the shop’s Rewards page as first name and state, labelled as samples. No email is sent: contact winners yourself.</p>, confirm: 'Publish winners' });
    if (!ok) return;
    change((db2) => ({ ...db2, draws: db2.draws.map((x) => (x.id === d.id ? { ...x, published: true } : x)) }), { action: 'Updated', entity: 'Lucky draw', entityId: d.id, summary: `${d.name}: winners published` });
    toast('Winners published');
  };
  const del = async (d: Draw) => {
    if (await confirm({ title: `Delete ${d.name}?`, body: <p className="mb-0">Only drafts can be deleted. You can undo for 5 seconds.</p>, confirm: 'Delete draft', danger: true })) remove('draws', d.id, d.name);
  };

  const columns: Column<Draw>[] = [
    { key: 'name', label: 'Campaign', render: (d) => d.name, sort: (d) => d.name, mobile: 'title' },
    { key: 'period', label: 'Period', render: (d) => <span className="small">{fmtDate(d.startsAt)} – {fmtDate(d.endsAt)}</span>, sort: (d) => d.startsAt },
    { key: 'prizes', label: 'Prizes', render: (d) => d.prizes.map((p) => `${p.qty} × ${p.name}`).join(', '), hideBelow: 'xl' },
    { key: 'entrants', label: 'Entrants', align: 'end', render: (d) => <span className="tabular">{entrantsFor(db, d).length}</span>, hideBelow: 'lg' },
    { key: 'winners', label: 'Winners', render: (d) => (d.winners.length ? `${d.winners.length}${d.published ? ', published' : ', not published'}` : '—'), hideBelow: 'lg' },
    { key: 'status', label: 'Status', render: (d) => <Chip tone={drawState(d) === 'Running' ? 'success' : drawState(d) === 'Scheduled' ? 'neutral' : 'muted'}>{drawState(d)}</Chip>, sort: (d) => drawState(d) },
  ];
  const actions: RowAction<Draw>[] = [
    { label: 'View', icon: 'eye', inline: true, run: (d) => setOpenId(d.id) },
    { label: 'Edit', icon: 'edit', inline: true, run: (d) => setEditing(d), show: (d) => canU && (drawState(d) === 'Draft' || drawState(d) === 'Scheduled') },
    { label: 'Pick winners', icon: 'dice', run: pick, show: (d) => canU && drawState(d) !== 'Draft' && !d.winners.length },
    { label: 'Delete', icon: 'trash', danger: true, run: (d) => void del(d), show: (d) => canD && drawState(d) === 'Draft' },
  ];

  return (
    <>
      <PageHeader title="Lucky draw" count={db.draws.length} sub="Campaigns, entrants and winners. The two starting campaigns are sample data." actions={canC && <Button onClick={() => setEditing('new')}><Icon name="plus" size={18} /> New campaign</Button>} />
      <DataTable
        rows={db.draws}
        columns={columns}
        rowId={(d) => d.id}
        noun={['campaign', 'campaigns']}
        filters={[{ key: 'state', label: 'Status', options: ['Draft', 'Scheduled', 'Running', 'Ended'].map((s) => ({ value: s, label: s })), test: (d, v) => drawState(d) === v }]}
        actions={actions}
        csv={(d) => ({ Campaign: d.name, Starts: fmtDate(d.startsAt), Ends: fmtDate(d.endsAt), Prizes: d.prizes.map((p) => `${p.qty} x ${p.name}`).join('; '), Entrants: entrantsFor(db, d).length, Winners: d.winners.map((w) => person(w.customerId)).join('; '), Status: drawState(d) })}
        defaultSort={{ key: 'period', dir: 'desc' }}
        empty={<EmptyState icon="gift" title="No campaigns yet" action={canC && <Button size="sm" onClick={() => setEditing('new')}>New campaign</Button>} />}
      />
      {editing && <DrawForm d={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <Offcanvas show={!!open} onHide={() => setOpenId(null)} placement="end" aria-labelledby="draw-title">
        {open && (
          <>
            <Offcanvas.Header closeButton><Offcanvas.Title id="draw-title" className="h5">{open.name}</Offcanvas.Title></Offcanvas.Header>
            <Offcanvas.Body>
              <Facts items={[
                ['Status', <Chip key="s">{drawState(open)}</Chip>],
                ['Period', `${fmtDate(open.startsAt)} – ${fmtDate(open.endsAt)}`],
                ['Entry rule', open.entryRule],
                ['Prizes', open.prizes.map((p) => `${p.qty} × ${p.name}`).join(', ')],
                ['Entrants', `${entrantsFor(db, open).length} people, ${entrantsFor(db, open).reduce((n, e) => n + e.entries, 0)} entries`],
              ]} />
              <h3 className="h6 mt-4">Winners <span className="small text-muted-2 fw-normal">(sample names)</span></h3>
              {open.winners.length ? (
                <ol className="mb-3">{open.winners.map((w, i) => <li key={i}>{person(w.customerId)} · {w.prize}</li>)}</ol>
              ) : <p className="text-muted-2 small">Not drawn yet.</p>}
              {open.published && <Alert variant="success" className="adm-alert py-2 small">Published on the Rewards page.</Alert>}
              {canU && drawState(open) !== 'Draft' && (
                <div className="d-flex flex-wrap gap-2">
                  <Button variant={open.winners.length ? 'outline-dark' : 'primary'} onClick={() => pick(open)}><Icon name="dice" size={18} /> {open.winners.length ? 'Re-draw' : 'Pick winners'}</Button>
                  {open.winners.length > 0 && !open.published && <Button onClick={() => void publish(open)}>Publish winners</Button>}
                </div>
              )}
            </Offcanvas.Body>
          </>
        )}
      </Offcanvas>
    </>
  );
}

type DF = { name: string; startsAt: string; endsAt: string; prize: string; qty: number | ''; entryRule: string; draft: boolean };
function DrawForm({ d, onClose }: { d: Draw | null; onClose: () => void }) {
  const { db, save, toast } = useAdmin();
  const { saving, run } = useSaving();
  const f = useForm<DF>(
    d ? { name: d.name, startsAt: toInputDate(d.startsAt), endsAt: toInputDate(d.endsAt), prize: d.prizes[0]?.name ?? '', qty: d.prizes[0]?.qty ?? 1, entryRule: d.entryRule, draft: d.status === 'Draft' }
      : { name: '', startsAt: '', endsAt: '', prize: '', qty: 3, entryRule: 'One entry per RM 20 spent as a member', draft: true },
    {
      name: req('a campaign name'),
      startsAt: (v) => (!v ? 'Choose a start date.' : null),
      endsAt: (v, all) => (!v ? 'Choose an end date.' : all.startsAt && v < all.startsAt ? 'The end must be after the start.' : null),
      prize: req('a prize'),
      qty: (v) => (v === '' || Number(v) < 1 || !Number.isInteger(Number(v)) ? 'Enter 1 or more.' : null),
      entryRule: req('the entry rule'),
    },
  );
  const submit = () => {
    if (!f.validateAll()) return;
    run(() => {
      const v = f.values;
      const rec: Draw = {
        id: d?.id ?? uid('d'), name: v.name.trim(), startsAt: fromInputDate(v.startsAt), endsAt: fromInputDate(v.endsAt, true),
        prizes: [{ name: v.prize.trim(), qty: Number(v.qty) }], entryRule: v.entryRule.trim(), entrants: d?.entrants ?? [], winners: d?.winners ?? [], published: d?.published ?? false,
        status: v.draft ? 'Draft' : 'Scheduled',
      };
      save('draws', rec);
      toast(`${rec.name} saved`);
      onClose();
    });
  };
  return (
    <FormModal show title={d ? `Edit ${d.name}` : 'New campaign'} onHide={onClose} onSubmit={submit} saving={saving}>
      <Field f={f} name="name" label="Name" required />
      <div className="row">
        <Field f={f} name="startsAt" label="Starts" type="date" required className="col-sm-6" />
        <Field f={f} name="endsAt" label="Ends" type="date" required className="col-sm-6" />
        <Field f={f} name="prize" label="Prize" as="select" required options={[{ value: '', label: 'Choose a product' }, ...db.products.filter((p) => p.status === 'Active').map((p) => ({ value: p.name, label: p.name }))]} className="col-sm-8" />
        <Field f={f} name="qty" label="How many" type="number" min={1} step={1} required className="col-sm-4" />
      </div>
      <Field f={f} name="entryRule" label="Entry rule" required />
      <Form.Check type="switch" id="f-draft" label="Keep as a draft (not shown on the shop)" checked={f.values.draft} onChange={(e) => f.set('draft', e.target.checked)} />
    </FormModal>
  );
}
