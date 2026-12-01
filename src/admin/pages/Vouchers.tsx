// 7. Vouchers: any field can change until the first use; after that, only the end date and limit.
// Delete only when unused; otherwise Deactivate.
import { useState } from 'react';

import { useSearchParams } from 'react-router-dom';
import { useAdmin } from '../db';
import { Icon } from '../icons';
import { can } from '../perms';
import { voucherState } from '../stats';
import type { Voucher, VoucherType } from '../types';
import { Button, Chip, DataTable, EmptyState, Field, FormModal, PageHeader, fmtDate, fromInputDate, rm, toInputDate, todayInput, useConfirm, useForm, useSaving, type Column, type RowAction } from '../ui';

const describe = (v: Voucher) => (v.type === 'Percent' ? `${v.value}% off` : v.type === 'Fixed' ? `${rm(v.value)} off` : 'Free shipping');

export default function Vouchers() {
  const { db, me, change, remove, toast } = useAdmin();
  const confirm = useConfirm();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Voucher | 'new' | null>(params.get('new') ? 'new' : null);
  const canC = can(me?.role, 'vouchers', 'C');
  const canU = can(me?.role, 'vouchers', 'U');
  const canD = can(me?.role, 'vouchers', 'D');
  const close = () => {
    setEditing(null);
    if (params.get('new')) setParams((p) => { p.delete('new'); return p; }, { replace: true });
  };
  const setActive = (v: Voucher, active: boolean) => {
    change((d) => ({ ...d, vouchers: d.vouchers.map((x) => (x.id === v.id ? { ...x, active } : x)) }), { action: 'Updated', entity: 'Voucher', entityId: v.id, summary: `${v.code}: ${active ? 'reactivated' : 'deactivated'}` });
    toast(`${v.code} ${active ? 'reactivated' : 'deactivated'}`);
  };
  const del = async (v: Voucher) => {
    if (v.used > 0) {
      const ok = await confirm({ title: `${v.code} has been used`, body: <p className="mb-0">It was used {v.used} times, so it stays for the order records. Deactivate it instead, so nobody can use it again.</p>, confirm: 'Deactivate', danger: true });
      if (ok) setActive(v, false);
      return;
    }
    if (await confirm({ title: `Delete ${v.code}?`, body: <p className="mb-0">It has never been used. You can undo for 5 seconds.</p>, confirm: 'Delete voucher', danger: true })) remove('vouchers', v.id, v.code);
  };

  const columns: Column<Voucher>[] = [
    { key: 'code', label: 'Code', render: (v) => <code className="fw-semibold">{v.code}</code>, sort: (v) => v.code, mobile: 'title' },
    { key: 'type', label: 'Offer', render: (v) => describe(v), sort: (v) => v.type },
    { key: 'min', label: 'Min. spend', align: 'end', render: (v) => <span className="tabular">{v.minSpend ? rm(v.minSpend) : '—'}</span>, sort: (v) => v.minSpend, hideBelow: 'xl' },
    { key: 'uses', label: 'Uses / limit', align: 'end', render: (v) => <span className="tabular">{v.used} / {v.usageLimit}</span>, sort: (v) => v.used },
    { key: 'dates', label: 'Runs', render: (v) => <span className="small">{fmtDate(v.startsAt)} – {fmtDate(v.endsAt)}</span>, sort: (v) => v.startsAt, hideBelow: 'lg' },
    { key: 'status', label: 'Status', render: (v) => <Chip tone={voucherState(v) === 'Active' ? 'success' : voucherState(v) === 'Scheduled' ? 'neutral' : 'muted'}>{voucherState(v)}</Chip>, sort: (v) => voucherState(v) },
  ];
  const actions: RowAction<Voucher>[] = [
    { label: 'Edit', icon: 'edit', inline: true, run: (v) => setEditing(v), show: () => canU },
    { label: 'Deactivate', icon: 'lock', run: (v) => setActive(v, false), show: (v) => canU && v.active },
    { label: 'Reactivate', icon: 'check', run: (v) => setActive(v, true), show: (v) => canU && !v.active },
    { label: 'Delete', icon: 'trash', danger: true, run: (v) => void del(v), show: () => canD },
  ];

  return (
    <>
      <PageHeader title="Vouchers" count={db.vouchers.length} sub="RUVIA10 and PERLIS15 are the codes the shop accepts at checkout." actions={canC && <Button onClick={() => setEditing('new')}><Icon name="plus" size={18} /> Create voucher</Button>} />
      <DataTable
        rows={db.vouchers}
        columns={columns}
        rowId={(v) => v.id}
        noun={['voucher', 'vouchers']}
        search={{ placeholder: 'Search codes', text: (v) => v.code }}
        filters={[{ key: 'state', label: 'Status', options: ['Active', 'Scheduled', 'Expired', 'Deactivated', 'Used up'].map((s) => ({ value: s, label: s })), test: (v, s) => voucherState(v) === s }]}
        actions={actions}
        csv={(v) => ({ Code: v.code, Offer: describe(v), 'Min spend (RM)': v.minSpend, Used: v.used, Limit: v.usageLimit, Starts: fmtDate(v.startsAt), Ends: fmtDate(v.endsAt), Status: voucherState(v) })}
        defaultSort={{ key: 'status', dir: 'asc' }}
        empty={<EmptyState icon="ticket" title="No vouchers yet" action={canC && <Button size="sm" onClick={() => setEditing('new')}>Create voucher</Button>} />}
      />
      {editing && <VoucherForm v={editing === 'new' ? null : editing} onClose={close} />}
    </>
  );
}

type VF = { code: string; type: VoucherType; value: number | ''; minSpend: number | ''; startsAt: string; endsAt: string; usageLimit: number | ''; appliesTo: string };

function VoucherForm({ v, onClose }: { v: Voucher | null; onClose: () => void }) {
  const { db, save, toast } = useAdmin();
  const { saving, run } = useSaving();
  const locked = !!v && v.used > 0;
  const today = todayInput();
  const empty: VF = { code: '', type: 'Percent', value: '', minSpend: 0, startsAt: today, endsAt: '', usageLimit: 100, appliesTo: 'all' };
  const f = useForm<VF>(
    v ? { code: v.code, type: v.type, value: v.value, minSpend: v.minSpend, startsAt: toInputDate(v.startsAt), endsAt: toInputDate(v.endsAt), usageLimit: v.usageLimit, appliesTo: v.appliesTo } : empty,
    {
      code: (x) => (!x ? 'Enter a code.' : !/^[A-Z0-9]{4,16}$/.test(String(x).toUpperCase()) ? 'Use 4 to 16 letters and numbers, no spaces.' : db.vouchers.some((o) => o.code === String(x).toUpperCase() && o.id !== v?.id) ? 'That code already exists.' : null),
      value: (x, all) => (all.type === 'Free shipping' ? null : x === '' || Number(x) <= 0 ? 'Enter a value above 0.' : all.type === 'Percent' && Number(x) > 90 ? 'Use 90% or less.' : null),
      minSpend: (x) => (x === '' || Number(x) < 0 ? 'Enter 0 or more.' : null),
      startsAt: (x) => (!x ? 'Choose a start date.' : null),
      endsAt: (x, all) => (!x ? 'Choose an end date.' : all.startsAt && x < all.startsAt ? 'The end date must be after the start date.' : null),
      usageLimit: (x) => (x === '' || Number(x) < 1 || !Number.isInteger(Number(x)) ? 'Enter a whole number, 1 or more.' : v && Number(x) < v.used ? `It’s already been used ${v.used} times.` : null),
    },
  );
  const submit = (again: boolean) => {
    if (!f.validateAll()) return;
    run(() => {
      const x = f.values;
      const code = x.code.toUpperCase();
      const rec: Voucher = {
        id: v?.id ?? code, code, type: x.type, value: x.type === 'Free shipping' ? 0 : Number(x.value), minSpend: Number(x.minSpend),
        startsAt: fromInputDate(x.startsAt), endsAt: fromInputDate(x.endsAt, true), usageLimit: Number(x.usageLimit), used: v?.used ?? 0, appliesTo: x.appliesTo, active: v?.active ?? true,
      };
      save('vouchers', rec, `${code}: ${describe(rec)}`);
      toast(`${code} saved`);
      if (again) f.reset(empty);
      else onClose();
    });
  };
  const opts = (a: [string, string][]) => a.map(([value, label]) => ({ value, label }));
  return (
    <FormModal show size="lg" title={v ? `Edit ${v.code}` : 'Create voucher'} onHide={onClose} onSubmit={() => submit(false)} saving={saving} addAnother={v ? undefined : () => submit(true)}>
      {locked && <p className="small adm-note">Used {v!.used} times, so only the end date and usage limit can change.</p>}
      <fieldset disabled={locked} className="row">
        <Field f={f} name="code" label="Code" required help="Shoppers type this at checkout." className="col-md-6" />
        <Field f={f} name="type" label="Type" as="select" options={opts([['Percent', 'Percent off'], ['Fixed', 'Fixed RM off'], ['Free shipping', 'Free shipping']])} className="col-md-6" />
        {f.values.type !== 'Free shipping' && <Field f={f} name="value" label="Value" type="number" min={0} step="0.5" required prefix={f.values.type === 'Percent' ? '%' : 'RM'} className="col-md-6" />}
        <Field f={f} name="minSpend" label="Minimum spend" type="number" min={0} step={1} prefix="RM" className="col-md-6" />
        <Field f={f} name="startsAt" label="Starts" type="date" required className="col-md-6" />
        <Field f={f} name="appliesTo" label="Applies to" as="select" options={[{ value: 'all', label: 'Every product' }, ...db.categories.map((c) => ({ value: c.id, label: c.name }))]} className="col-md-6" />
      </fieldset>
      <div className="row">
        <Field f={f} name="endsAt" label="Ends" type="date" required className="col-md-6" />
        <Field f={f} name="usageLimit" label="Usage limit" type="number" min={1} step={1} required className="col-md-6" />
      </div>
    </FormModal>
  );
}
