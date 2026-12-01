// 9. Content: home banners, recipes and FAQ entries. Edit, reorder, schedule,
// preview before publishing; banners can be unpublished instead of deleted.
import { useState } from 'react';
import { Form, Nav, Tab, Tabs } from 'react-bootstrap';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { can } from '../perms';
import { iso } from '../seed';
import type { ContentItem, ContentType } from '../types';
import { Button, Chip, DataTable, EmptyState, Field, FormModal, PageHeader, fmtDate, fromInputDate, readImage, req, toInputDate, todayInput, useConfirm, useForm, useListParams, useSaving, type Column, type RowAction } from '../ui';

const TYPES: { id: ContentType; label: string; one: string }[] = [
  { id: 'banner', label: 'Home banners', one: 'banner' },
  { id: 'recipe', label: 'Recipes', one: 'recipe' },
  { id: 'faq', label: 'FAQ', one: 'FAQ entry' },
];

export default function Content() {
  const { db, me, change, remove, toast } = useAdmin();
  const confirm = useConfirm();
  const { get, set } = useListParams();
  const type = (get('type', 'banner') as ContentType) || 'banner';
  const meta = TYPES.find((t) => t.id === type)!;
  const [editing, setEditing] = useState<ContentItem | 'new' | null>(null);
  const canC = can(me?.role, 'content', 'C');
  const canU = can(me?.role, 'content', 'U');
  const canD = can(me?.role, 'content', 'D');
  const rows = db.content.filter((c) => c.type === type).sort((a, b) => a.order - b.order);
  const state = (c: ContentItem) => (c.status === 'Published' && new Date(c.publishAt).getTime() > Date.now() ? 'Scheduled' : c.status);

  const setStatus = (c: ContentItem, status: ContentItem['status']) => {
    change((d) => ({ ...d, content: d.content.map((x) => (x.id === c.id ? { ...x, status, updatedAt: iso(Date.now()) } : x)) }), { action: 'Updated', entity: 'Content', entityId: c.id, summary: `${c.title}: ${status.toLowerCase()}` });
    toast(`${c.title} ${status.toLowerCase()}`);
  };
  const move = (c: ContentItem, dir: -1 | 1) => {
    const i = rows.findIndex((x) => x.id === c.id);
    const other = rows[i + dir];
    if (!other) return;
    change((d) => ({ ...d, content: d.content.map((x) => (x.id === c.id ? { ...x, order: other.order } : x.id === other.id ? { ...x, order: c.order } : x)) }), { action: 'Updated', entity: 'Content', entityId: c.id, summary: `${c.title} moved ${dir < 0 ? 'up' : 'down'}` });
  };
  const del = async (c: ContentItem) => {
    const ok = await confirm({
      title: `Delete ${c.title}?`,
      body: <p className="mb-0">{c.type === 'banner' ? 'To take it off the home page but keep it, choose Unpublish instead. ' : ''}You can undo for 5 seconds.</p>,
      confirm: 'Delete',
      danger: true,
    });
    if (ok) remove('content', c.id, c.title);
  };

  const columns: Column<ContentItem>[] = [
    { key: 'order', label: 'Order', render: (c) => {
      const i = rows.findIndex((x) => x.id === c.id);
      return canU ? (
        <span className="d-inline-flex gap-1 align-items-center">
          <span className="tabular me-1">{i + 1}</span>
          <button type="button" className="btn btn-icon btn-icon-sm" aria-label={`Move ${c.title} up`} disabled={i === 0} onClick={() => move(c, -1)}><Icon name="arrowUp" size={16} /></button>
          <button type="button" className="btn btn-icon btn-icon-sm" aria-label={`Move ${c.title} down`} disabled={i === rows.length - 1} onClick={() => move(c, 1)}><Icon name="arrowDown" size={16} /></button>
        </span>
      ) : <span className="tabular">{i + 1}</span>;
    }, sort: (c) => c.order, mobile: 'hide' },
    { key: 'title', label: type === 'faq' ? 'Question' : type === 'banner' ? 'Headline' : 'Title', render: (c) => c.title, sort: (c) => c.title, mobile: 'title' },
    { key: 'publish', label: 'Publish date', render: (c) => <span className="small">{fmtDate(c.publishAt)}</span>, sort: (c) => c.publishAt, hideBelow: 'lg' },
    { key: 'edited', label: 'Last edited', render: (c) => <span className="small">{fmtDate(c.updatedAt)}</span>, sort: (c) => c.updatedAt, hideBelow: 'xl' },
    { key: 'status', label: 'Status', render: (c) => <Chip tone={state(c) === 'Scheduled' ? 'neutral' : undefined}>{state(c)}</Chip>, sort: (c) => state(c) },
  ];
  const actions: RowAction<ContentItem>[] = [
    { label: 'Edit', icon: 'edit', inline: true, run: (c) => setEditing(c), show: () => canU },
    { label: 'Publish', icon: 'check', run: (c) => setStatus(c, 'Published'), show: (c) => canU && c.status !== 'Published' },
    { label: 'Unpublish', icon: 'archive', run: (c) => setStatus(c, 'Unpublished'), show: (c) => canU && c.status === 'Published' },
    { label: 'Delete', icon: 'trash', danger: true, run: (c) => void del(c), show: () => canD },
  ];

  return (
    <>
      <PageHeader title="Content" sub="What the shop shows on Home, Recipes and Help." actions={canC && <Button onClick={() => setEditing('new')}><Icon name="plus" size={18} /> Add {meta.one}</Button>} />
      <Nav variant="pills" className="adm-pills mb-3" activeKey={type} onSelect={(k) => k && set({ type: k, q: null, sort: null, dir: null })}>
        {TYPES.map((t) => (
          <Nav.Item key={t.id}><Nav.Link eventKey={t.id}>{t.label} <span className="adm-pill-count">{db.content.filter((c) => c.type === t.id).length}</span></Nav.Link></Nav.Item>
        ))}
      </Nav>
      <DataTable
        key={type}
        rows={rows}
        columns={columns}
        rowId={(c) => c.id}
        noun={[meta.one, meta.label.toLowerCase()]}
        search={{ placeholder: `Search ${meta.label.toLowerCase()}`, text: (c) => `${c.title} ${c.body}` }}
        filters={[{ key: 'cstatus', label: 'Status', options: ['Draft', 'Published', 'Scheduled', 'Unpublished'].map((s) => ({ value: s, label: s })), test: (c, v) => state(c) === v }]}
        actions={actions}
        csv={(c) => ({ Type: c.type, Order: c.order, Title: c.title, Status: state(c), 'Publish date': fmtDate(c.publishAt), 'Last edited': fmtDate(c.updatedAt) })}
        defaultSort={{ key: 'order', dir: 'asc' }}
        empty={<EmptyState icon="image" title={`No ${meta.label.toLowerCase()} yet`} action={canC && <Button size="sm" onClick={() => setEditing('new')}>Add {meta.one}</Button>} />}
      />
      {editing && <ContentForm type={type} item={editing === 'new' ? null : editing} nextOrder={Math.max(0, ...rows.map((r) => r.order)) + 1} onClose={() => setEditing(null)} />}
    </>
  );
}

type FF = { title: string; body: string; link: string; buttonText: string; image: string; linkedProducts: string; publishAt: string; status: ContentItem['status'] };

function ContentForm({ type, item, nextOrder, onClose }: { type: ContentType; item: ContentItem | null; nextOrder: number; onClose: () => void }) {
  const { db, save, toast } = useAdmin();
  const { saving, run } = useSaving();
  const [imgErr, setImgErr] = useState<string | null>(null);
  const one = TYPES.find((t) => t.id === type)!.one;
  const f = useForm<FF>(
    item
      ? { title: item.title, body: item.body, link: item.link, buttonText: item.buttonText, image: item.image ?? '', linkedProducts: item.linkedProducts[0] ?? '', publishAt: toInputDate(item.publishAt), status: item.status }
      : { title: '', body: '', link: type === 'faq' ? '#/help' : '#/shop', buttonText: type === 'banner' ? 'Shop now' : '', image: '', linkedProducts: '', publishAt: todayInput(), status: 'Draft' },
    {
      title: req(type === 'faq' ? 'the question' : 'a title'),
      body: (v) => (type !== 'banner' && !String(v).trim() ? `Enter the ${type === 'faq' ? 'answer' : 'ingredients and steps'}.` : null),
      link: (v) => (type === 'banner' && !/^#\/[\w\-/]*$/.test(String(v)) ? 'Use a shop link that starts with #/, like #/shop.' : null),
      publishAt: (v) => (!v ? 'Choose a date.' : null),
    },
  );
  const submit = () => {
    if (!f.validateAll()) return;
    run(() => {
      const v = f.values;
      const rec: ContentItem = {
        id: item?.id ?? uid(type), type, title: v.title.trim(), body: v.body.trim(), image: v.image || undefined, link: v.link.trim(), buttonText: v.buttonText.trim(),
        linkedProducts: v.linkedProducts ? [v.linkedProducts] : [], status: v.status, publishAt: fromInputDate(v.publishAt), order: item?.order ?? nextOrder, updatedAt: iso(Date.now()),
      };
      save('content', rec);
      toast(`${rec.title} saved`);
      onClose();
    });
  };
  const product = db.products.find((p) => p.id === f.values.linkedProducts);
  return (
    <FormModal show size="lg" title={item ? `Edit ${one}` : `Add ${one}`} onHide={onClose} onSubmit={submit} saving={saving}>
      <Tabs defaultActiveKey="edit" id="content-tabs" className="adm-tabs mb-3">
        <Tab eventKey="edit" title="Edit">
          <Field f={f} name="title" label={type === 'faq' ? 'Question' : type === 'banner' ? 'Headline' : 'Title'} required />
          <Field f={f} name="body" label={type === 'faq' ? 'Answer' : type === 'banner' ? 'Internal note' : 'Ingredients and steps'} as="textarea" rows={type === 'recipe' ? 8 : 3} required={type !== 'banner'} />
          {type === 'banner' && (
            <div className="row">
              <Field f={f} name="buttonText" label="Button text" className="col-sm-6" />
              <Field f={f} name="link" label="Button link" required help="A shop link, e.g. #/shop" className="col-sm-6" />
              <Form.Group controlId="f-image" className="col-12 mb-3">
                <Form.Label>Image</Form.Label>
                <Form.Control type="file" accept="image/*" onChange={async (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0];
                  if (!file) return;
                  try { f.set('image', await readImage(file)); setImgErr(null); } catch (er) { setImgErr((er as Error).message); }
                }} />
                <Form.Text className="text-muted-2">From this computer, under 400 KB.</Form.Text>
                {imgErr && <div className="small text-action" role="alert">{imgErr}</div>}
              </Form.Group>
            </div>
          )}
          {type !== 'faq' && <Field f={f} name="linkedProducts" label="Linked product" as="select" options={[{ value: '', label: 'None' }, ...db.products.filter((p) => p.status === 'Active').map((p) => ({ value: p.id, label: p.name }))]} />}
          <div className="row">
            <Field f={f} name="status" label="Status" as="select" options={['Draft', 'Published', 'Unpublished'].map((s) => ({ value: s, label: s }))} className="col-sm-6" />
            <Field f={f} name="publishAt" label="Publish on" type="date" required help="A future date schedules it." className="col-sm-6" />
          </div>
        </Tab>
        <Tab eventKey="preview" title="Preview">
          <p className="small text-muted-2">Roughly how it will look on the shop.</p>
          {type === 'banner' ? (
            <div className="adm-preview-banner" data-bs-theme="dark">
              {f.values.image && <img src={f.values.image} alt="" />}
              <div>
                <p className="adm-preview-title">{f.values.title || 'Headline'}</p>
                {f.values.buttonText && <span className="btn btn-light btn-sm">{f.values.buttonText}</span>}
              </div>
            </div>
          ) : (
            <div className="adm-preview">
              <p className="h5">{f.values.title || 'Title'}</p>
              <p className="mb-2" style={{ whiteSpace: 'pre-line' }}>{f.values.body || '…'}</p>
              {product && <p className="small text-muted-2 mb-0">Uses {product.name}</p>}
            </div>
          )}
        </Tab>
      </Tabs>
    </FormModal>
  );
}
