// Settings (update only): store details, shipping, SST, demo states and the sample data switch.
import { useState, type FormEvent } from 'react';
import { Form } from 'react-bootstrap';
import { useAdmin } from '../db';
import { Icon } from '../icons';
import type { Settings as S } from '../types';
import { Button, Card, Field, PageHeader, SaveBar, email, money, req, useConfirm, useForm, useSaving, useUnsavedGuard } from '../ui';

type SF = Omit<S, 'shippingStandard' | 'shippingExpress' | 'freeShippingThreshold' | 'sstRate'> & { shippingStandard: number | ''; shippingExpress: number | ''; freeShippingThreshold: number | ''; sstRate: number | '' };

export default function Settings() {
  const { db, saveSettings, samples, sampleData, toast } = useAdmin();
  const [busy, setBusy] = useState(false);
  const confirm = useConfirm();
  const { saving, run } = useSaving();
  const f = useForm<SF>(db.settings, {
    storeName: req('the store name'),
    email: email,
    phone: req('a phone number'),
    shippingStandard: money('the standard rate'),
    shippingExpress: money('the express rate'),
    freeShippingThreshold: money('the free-shipping amount'),
    sstRate: (v) => (v === '' || Number(v) < 0 || Number(v) > 20 ? 'Enter a rate from 0 to 20%.' : null),
  });
  useUnsavedGuard(f.dirty && !saving);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.validateAll()) return;
    run(() => {
      const v = f.values;
      const s: S = { ...v, shippingStandard: Number(v.shippingStandard), shippingExpress: Number(v.shippingExpress), freeShippingThreshold: Number(v.freeShippingThreshold), sstRate: Number(v.sstRate) };
      saveSettings(s);
      f.reset(v);
      toast('Settings saved');
    });
  };
  const samplesSwitch = async (action: 'remove' | 'add') => {
    const ok = await confirm(
      action === 'remove'
        ? {
            title: 'Remove the sample data?',
            body: <p className="mb-0">The sample orders, reviews and lucky draws are deleted, and so are sample customers with no real orders. Products, stock, vouchers, content and real orders stay. You can add the samples back later.</p>,
            confirm: 'Remove sample data',
            danger: true,
          }
        : { title: 'Add the sample data back?', body: <p className="mb-0">120 sample orders, 40 customers, 60 reviews and 2 lucky draws are added for demos. Records that still exist are left as they are.</p>, confirm: 'Add sample data' },
    );
    if (!ok) return;
    setBusy(true);
    try {
      await sampleData(action);
      toast(action === 'remove' ? 'Sample data removed' : 'Sample data added');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That didn’t work. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" sub="Delivery fees and the free-delivery amount apply to the shop straight away." />
      <Form noValidate onSubmit={submit} className="adm-form">
        <div className="adm-grid adm-grid-2">
          <Card title="Store">
            <Field f={f} name="storeName" label="Store name" required />
            <Field f={f} name="email" label="Contact email" type="email" required />
            <Field f={f} name="phone" label="Phone" required />
            <Field f={f} name="address" label="Address" as="textarea" rows={2} />
          </Card>
          <Card title="Shipping and tax">
            <div className="row">
              <Field f={f} name="shippingStandard" label="Standard delivery" type="number" min={0} step="0.5" prefix="RM" required className="col-sm-6" />
              <Field f={f} name="shippingExpress" label="Express delivery" type="number" min={0} step="0.5" prefix="RM" required className="col-sm-6" />
              <Field f={f} name="freeShippingThreshold" label="Free standard delivery from" type="number" min={0} step={1} prefix="RM" required className="col-sm-6" />
              <Field f={f} name="sstRate" label="SST rate" type="number" min={0} step="0.5" prefix="%" required help="The shop’s sample prices include tax, so this is 0." className="col-sm-6" />
            </div>
          </Card>
          <Card title="Demo states">
            <p className="small text-muted-2">To show the loading and error states in a presentation.</p>
            <Form.Check type="switch" id="f-demoSlow" className="mb-2" label="Slow loading (skeletons for about a second)" checked={f.values.demoSlow} onChange={(e) => f.set('demoSlow', e.target.checked)} />
            <Form.Check type="switch" id="f-demoError" label="Lists fail to load (error state with Retry)" checked={f.values.demoError} onChange={(e) => f.set('demoError', e.target.checked)} />
          </Card>
          <Card title="Sample data">
            <p className="small text-muted-2">
              {samples > 0
                ? `The database holds ${samples} sample records (orders, customers, reviews and lucky draws) for demos. Remove them before taking real orders.`
                : 'No sample data. Add it back for a demo; it’s marked as sample in the orders list.'}
            </p>
            {samples > 0 ? (
              <Button variant="outline-danger" disabled={busy} onClick={() => void samplesSwitch('remove')}><Icon name="trash" size={18} /> Remove sample data</Button>
            ) : (
              <Button variant="outline-dark" disabled={busy} onClick={() => void samplesSwitch('add')}><Icon name="refresh" size={18} /> Add sample data</Button>
            )}
          </Card>
        </div>
        <SaveBar saving={saving} dirty={f.dirty} onCancel={() => f.reset(db.settings)} label="Save settings" />
      </Form>
    </>
  );
}
