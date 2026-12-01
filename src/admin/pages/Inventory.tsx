// 3. Inventory: stock changes only through adjustment entries; a wrong entry is reversed, never deleted.
import { useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { can } from '../perms';
import { iso } from '../seed';
import type { AdjustmentType, AdminProduct, InventoryItem } from '../types';
import { Button, Chip, DataTable, EmptyState, Field, FormModal, PageHeader, fmtDate, fmtDateTime, useForm, useSaving, type Column, type RowAction } from '../ui';
import { Thumb } from './Products';

type Row = InventoryItem & { p: AdminProduct };
const level = (r: InventoryItem) => (r.onHand <= 0 ? 'Out of stock' : r.onHand < r.reorderLevel ? 'Low stock' : 'In stock');

export default function Inventory() {
  const { db, me, change, toast } = useAdmin();
  const [adjust, setAdjust] = useState<Row | null>(null);
  const [reorder, setReorder] = useState<Row | null>(null);
  const [history, setHistory] = useState<string | null>(null);
  const canC = can(me?.role, 'inventory', 'C');
  const canU = can(me?.role, 'inventory', 'U');
  const rows: Row[] = db.inventory.map((i) => ({ ...i, p: db.products.find((p) => p.id === i.productId)! })).filter((r) => r.p);
  const open = rows.find((r) => r.id === history) ?? null;
  const who = (id: string) => db.users.find((u) => u.id === id)?.name ?? id;

  const addAdjustment = (r: Row, type: AdjustmentType, qty: number, note: string) => {
    const a = { id: uid('adj'), type, qty, note, by: me!.id, at: iso(Date.now()) };
    change(
      (d) => ({ ...d, inventory: d.inventory.map((i) => (i.id === r.id ? { ...i, onHand: i.onHand + qty, lastRestock: type === 'Restock' ? a.at : i.lastRestock, adjustments: [a, ...i.adjustments] } : i)) }),
      { action: 'Created', entity: 'Stock', entityId: r.p.id, summary: `${r.p.name}: ${type.toLowerCase()} ${qty > 0 ? '+' : ''}${qty}` },
    );
    toast(`${r.p.name}: stock now ${r.onHand + qty}`);
  };

  const columns: Column<Row>[] = [
    { key: 'img', label: 'Image', render: (r) => <Thumb p={r.p} size={36} />, mobile: 'hide' },
    { key: 'name', label: 'Product', render: (r) => r.p.name, sort: (r) => r.p.name, mobile: 'title' },
    { key: 'sku', label: 'SKU', render: (r) => <span className="small tabular">{r.p.sku}</span>, hideBelow: 'lg' },
    { key: 'onHand', label: 'On hand', align: 'end', render: (r) => <strong className="tabular">{r.onHand}</strong>, sort: (r) => r.onHand },
    { key: 'reorder', label: 'Reorder level', align: 'end', render: (r) => <span className="tabular">{r.reorderLevel}</span>, sort: (r) => r.reorderLevel, hideBelow: 'lg' },
    { key: 'level', label: 'Level', render: (r) => <Chip>{level(r)}</Chip>, sort: (r) => r.onHand - r.reorderLevel },
    { key: 'last', label: 'Last restock', render: (r) => <span className="small">{fmtDate(r.lastRestock)}</span>, sort: (r) => r.lastRestock ?? '', hideBelow: 'xl' },
    { key: 'status', label: 'Product', render: (r) => <Chip>{r.p.status}</Chip>, hideBelow: 'xl' },
  ];
  const actions: RowAction<Row>[] = [
    { label: 'Adjust stock', icon: 'plus', inline: true, run: (r) => setAdjust(r), show: () => canC },
    { label: 'History', icon: 'clock', inline: true, run: (r) => setHistory(r.id) },
    { label: 'Set reorder level', icon: 'edit', run: (r) => setReorder(r), show: () => canU },
    { label: 'View product', icon: 'box', to: (r) => `/admin/products/${r.p.id}` },
  ];

  return (
    <>
      <PageHeader title="Inventory" count={rows.length} sub="Stock changes only through an adjustment, so every number has a reason." />
      <DataTable
        rows={rows}
        columns={columns}
        rowId={(r) => r.id}
        noun={['product', 'products']}
        search={{ placeholder: 'Search by product or SKU', text: (r) => `${r.p.name} ${r.p.sku}` }}
        filters={[
          { key: 'level', label: 'Level', options: [{ value: 'low', label: 'Low or out' }, { value: 'ok', label: 'In stock' }], test: (r, v) => (v === 'low' ? r.onHand < r.reorderLevel : r.onHand >= r.reorderLevel) },
          { key: 'pstatus', label: 'Product status', options: ['Active', 'Draft', 'Archived'].map((s) => ({ value: s, label: s })), test: (r, v) => r.p.status === v },
        ]}
        actions={actions}
        csv={(r) => ({ SKU: r.p.sku, Product: r.p.name, 'On hand': r.onHand, 'Reorder level': r.reorderLevel, Level: level(r), 'Last restock': fmtDate(r.lastRestock) })}
        defaultSort={{ key: 'level', dir: 'asc' }}
        empty={<EmptyState icon="layers" title="No stock records" text="Each product gets a stock record when it’s added." />}
      />
      {adjust && <AdjustForm row={adjust} onClose={() => setAdjust(null)} onSave={(t, q, n) => { addAdjustment(adjust, t, q, n); setAdjust(null); }} />}
      {reorder && (
        <ReorderForm
          row={reorder}
          onClose={() => setReorder(null)}
          onSave={(n) => {
            change((d) => ({ ...d, inventory: d.inventory.map((i) => (i.id === reorder.id ? { ...i, reorderLevel: n } : i)) }), { action: 'Updated', entity: 'Stock', entityId: reorder.p.id, summary: `${reorder.p.name}: reorder level ${n}` });
            toast(`Reorder level for ${reorder.p.name} set to ${n}`);
            setReorder(null);
          }}
        />
      )}
      <Offcanvas show={!!open} onHide={() => setHistory(null)} placement="end" aria-labelledby="hist-title">
        {open && (
          <>
            <Offcanvas.Header closeButton>
              <Offcanvas.Title id="hist-title" className="h5">{open.p.name}: stock history</Offcanvas.Title>
            </Offcanvas.Header>
            <Offcanvas.Body>
              <p className="mb-3"><strong className="tabular">{open.onHand}</strong> on hand · reorder at {open.reorderLevel} · <Link to={`/admin/products/${open.p.id}`}>View product</Link></p>
              {canC && <Button size="sm" className="mb-3" onClick={() => setAdjust(open)}><Icon name="plus" size={16} /> Adjust stock</Button>}
              {open.adjustments.length ? (
                <ul className="adm-timeline list-unstyled mb-0">
                  {open.adjustments.map((a) => (
                    <li key={a.id}>
                      <span className="small text-muted-2">{fmtDateTime(a.at)} · {who(a.by)}</span>
                      <span><strong className="tabular">{a.qty > 0 ? '+' : ''}{a.qty}</strong> {a.type}{a.note && `: ${a.note}`}</span>
                      {canC && a.type !== 'Reversal' && a.type !== 'Sale' && !open.adjustments.some((x) => x.note === `Reverses ${a.id}`) && (
                        <button type="button" className="btn btn-link btn-sm p-0 align-self-start" onClick={() => addAdjustment(open, 'Reversal', -a.qty, `Reverses ${a.id}`)}>
                          Reverse this entry
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon="clock" title="No adjustments yet" />
              )}
            </Offcanvas.Body>
          </>
        )}
      </Offcanvas>
    </>
  );
}

type AF = { type: AdjustmentType; qty: number | ''; note: string };
function AdjustForm({ row, onClose, onSave }: { row: Row; onClose: () => void; onSave: (t: AdjustmentType, qty: number, note: string) => void }) {
  const { saving, run } = useSaving();
  const f = useForm<AF>({ type: 'Restock', qty: '', note: '' }, {
    qty: (v, all) => {
      if (v === '' || Number(v) === 0) return 'Enter a quantity that isn’t 0.';
      if (!Number.isInteger(Number(v))) return 'Use a whole number.';
      if (all.type === 'Restock' && Number(v) < 0) return 'A restock adds stock, so use a positive number.';
      const signed = all.type === 'Damage' ? -Math.abs(Number(v)) : Number(v);
      if (row.onHand + signed < 0) return `That would take stock below 0 (now ${row.onHand}).`;
      return null;
    },
    note: (v, all) => (all.type !== 'Restock' && !String(v).trim() ? 'Say why, so the change can be checked later.' : null),
  });
  const qty = f.values.qty === '' ? 0 : f.values.type === 'Damage' ? -Math.abs(Number(f.values.qty)) : Number(f.values.qty);
  return (
    <FormModal show title={`Adjust stock: ${row.p.name}`} onHide={onClose} saving={saving} submitLabel="Save adjustment" onSubmit={() => f.validateAll() && run(() => onSave(f.values.type, qty, f.values.note.trim()))}>
      <Field f={f} name="type" label="Type" as="select" options={[{ value: 'Restock', label: 'Restock (adds stock)' }, { value: 'Damage', label: 'Damage (removes stock)' }, { value: 'Correction', label: 'Correction (+ or −)' }]} />
      <Field f={f} name="qty" label="Quantity" type="number" step={1} required help={f.values.type === 'Correction' ? 'Use a minus sign to remove stock.' : undefined} />
      <Field f={f} name="note" label="Note" as="textarea" rows={2} required={f.values.type !== 'Restock'} />
      <p className="small text-muted-2 mb-0">Stock goes from {row.onHand} to <strong className="text-ink">{row.onHand + qty}</strong>.</p>
    </FormModal>
  );
}

function ReorderForm({ row, onClose, onSave }: { row: Row; onClose: () => void; onSave: (n: number) => void }) {
  const { saving, run } = useSaving();
  const f = useForm<{ level: number | '' }>({ level: row.reorderLevel }, { level: (v) => (v === '' || Number(v) < 0 || !Number.isInteger(Number(v)) ? 'Enter a whole number, 0 or more.' : null) });
  return (
    <FormModal show title={`Reorder level: ${row.p.name}`} onHide={onClose} saving={saving} onSubmit={() => f.validateAll() && run(() => onSave(Number(f.values.level)))}>
      <Field f={f} name="level" label="Reorder when stock falls below" type="number" min={0} step={1} required help="Products under this level show in Low-stock alerts." />
    </FormModal>
  );
}
