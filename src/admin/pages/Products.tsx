// 1. Products: list, detail and the full-page create/edit form.
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Form, Tab, Tabs } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProductVisual } from '../../components/ProductVisual';
import { photosFor } from '../../data/photos';
import type { VisualKind } from '../../data/products';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { NotFound } from '../Layout';
import { can } from '../perms';
import { iso, slugify } from '../seed';
import type { AdminProduct, DB, ProductStatus } from '../types';
import { Button, Card, Chip, DataTable, EmptyState, Facts, Field, FormModal, PageHeader, SaveBar, fmtDate, fmtDateTime, money, readImage, req, rm,
  useConfirm, useForm, useSaving, useUnsavedGuard, type BulkAction, type Column, type RowAction, } from '../ui';

const VISUALS: VisualKind[] = ['juice', 'latte', 'powder', 'shot', 'gummies', 'scrub', 'sunscreen', 'serum', 'cream', 'paste', 'chili', 'ketchup'];

/** The product's uploaded image, else its shop photo (src/data/photos.ts), else its drawn pack. */
const imageOf = (p: Pick<AdminProduct, 'images' | 'slug'>) => p.images[0] ?? photosFor(p.slug)[0]?.thumb;

export function Thumb({ p, size = 44 }: { p: Pick<AdminProduct, 'images' | 'visual' | 'name' | 'slug'>; size?: number }) {
  const img = imageOf(p);
  return (
    <span className="adm-thumb" style={{ width: size, height: size }}>
      {img ? <img src={img} alt="" /> : <ProductVisual kind={p.visual} title="" />}
    </span>
  );
}

export const stockOf = (db: DB, id: string) => db.inventory.find((i) => i.productId === id);
export const stockLabel = (db: DB, id: string) => {
  const i = stockOf(db, id);
  if (!i) return 'Not tracked';
  return i.onHand <= 0 ? 'Out of stock' : i.onHand < i.reorderLevel ? 'Low stock' : 'In stock';
};

/** The delete rule for products: archive first; permanent only for Super Admin with no orders. */
export function useProductDelete() {
  const { db, me, change, remove, toast } = useAdmin();
  const confirm = useConfirm();
  return async (p: AdminProduct) => {
    const hasOrders = db.orders.some((o) => o.items.some((i) => i.productId === p.id));
    if (p.status !== 'Archived') {
      const ok = await confirm({ title: `Archive ${p.name}?`, body: <p className="mb-0">It leaves the shop but keeps its orders and stock history. You can make it active again later. Products are archived before they can be deleted.</p>, confirm: 'Archive product', danger: true });
      if (!ok) return false;
      change((d) => ({ ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, status: 'Archived' } : x)) }), { action: 'Updated', entity: 'Product', entityId: p.id, summary: `${p.name}: archived` });
      toast(`${p.name} archived`, 'ok', { label: 'Undo', run: () => change((d) => ({ ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, status: p.status } : x)) })) });
      return true;
    }
    if (me?.role !== 'super' || hasOrders) {
      await confirm({
        title: 'This product can’t be deleted',
        body: <p className="mb-0">{hasOrders ? `${p.name} appears in past orders, so it stays archived to keep those orders complete.` : 'Only a Super Admin can delete a product permanently. It stays archived.'}</p>,
        confirm: 'OK',
      });
      return false;
    }
    const ok = await confirm({ title: `Delete ${p.name} permanently?`, body: <p className="mb-0">This removes the product and its stock record. It has no orders. You can undo for 5 seconds.</p>, confirm: 'Delete permanently', danger: true });
    if (!ok) return false;
    remove('products', p.id, p.name);
    change((d) => ({ ...d, inventory: d.inventory.filter((i) => i.productId !== p.id) }));
    return true;
  };
}

export function Products() {
  const { db, me, change, toast } = useAdmin();
  const nav = useNavigate();
  const del = useProductDelete();
  const [catFor, setCatFor] = useState<AdminProduct[] | null>(null);
  const [newCat, setNewCat] = useState('');
  const canC = can(me?.role, 'products', 'C');
  const canU = can(me?.role, 'products', 'U');
  const canD = can(me?.role, 'products', 'D');
  const catName = (id: string) => db.categories.find((c) => c.id === id)?.name ?? '—';

  const setStatus = (rows: AdminProduct[], status: ProductStatus) => {
    const ids = rows.map((r) => r.id);
    change((d) => ({ ...d, products: d.products.map((p) => (ids.includes(p.id) ? { ...p, status } : p)) }), {
      action: 'Updated', entity: 'Product', entityId: ids.join(', '), summary: `${rows.length} set to ${status}`,
    });
    toast(rows.length === 1 ? `${rows[0].name} set to ${status}` : `${rows.length} products set to ${status}`);
  };
  const duplicate = (p: AdminProduct) => {
    const id = uid('p');
    const copy: AdminProduct = { ...p, id, name: `${p.name} (copy)`, slug: `${p.slug}-copy`, sku: `${p.sku}-COPY`, status: 'Draft', createdAt: iso(Date.now()) };
    change((d) => ({ ...d, products: [copy, ...d.products], inventory: [{ id, productId: id, onHand: 0, reorderLevel: 20, adjustments: [] }, ...d.inventory] }), {
      action: 'Created', entity: 'Product', entityId: id, summary: `${copy.name} (duplicate)`,
    });
    toast(`${copy.name} created as a draft`);
    nav(`/admin/products/${id}/edit`);
  };

  const columns: Column<AdminProduct>[] = [
    { key: 'img', label: 'Image', render: (p) => <Thumb p={p} />, mobile: 'hide' },
    { key: 'name', label: 'Name', render: (p) => p.name, sort: (p) => p.name, mobile: 'title' },
    { key: 'sku', label: 'SKU', render: (p) => <span className="tabular small">{p.sku}</span>, sort: (p) => p.sku, hideBelow: 'xl' },
    { key: 'cat', label: 'Category', render: (p) => catName(p.categoryId), sort: (p) => catName(p.categoryId), hideBelow: 'lg' },
    {
      key: 'price', label: 'Price', align: 'end', sort: (p) => p.salePrice ?? p.price,
      render: (p) => p.salePrice ? <span className="tabular"><span className="strike small me-1">{rm(p.price)}</span>{rm(p.salePrice)}</span> : <span className="tabular">{rm(p.price)}</span>,
    },
    { key: 'stock', label: 'Stock', align: 'end', sort: (p) => stockOf(db, p.id)?.onHand ?? 0, render: (p) => {
      const s = stockLabel(db, p.id);
      return <span className={`tabular ${s === 'In stock' ? '' : 'text-action fw-semibold'}`}>{stockOf(db, p.id)?.onHand ?? '—'}</span>;
    } },
    { key: 'status', label: 'Status', render: (p) => <Chip>{p.status}</Chip>, sort: (p) => p.status },
  ];
  const actions: RowAction<AdminProduct>[] = [
    { label: 'View', icon: 'eye', inline: true, to: (p) => `/admin/products/${p.id}` },
    { label: 'Edit', icon: 'edit', inline: true, to: (p) => `/admin/products/${p.id}/edit`, show: () => canU },
    { label: 'Duplicate', icon: 'copy', run: duplicate, show: () => canC },
    { label: 'Make active', icon: 'check', run: (p) => setStatus([p], 'Active'), show: (p) => canU && p.status !== 'Active' },
    { label: 'Archive', icon: 'archive', run: (p) => setStatus([p], 'Archived'), show: (p) => canU && p.status !== 'Archived' },
    { label: 'Delete', icon: 'trash', danger: true, run: (p) => void del(p), show: (p) => canD && p.status === 'Archived' },
  ];
  const bulk: BulkAction<AdminProduct>[] = canU
    ? [
        { label: 'Make active', icon: 'check', run: (r) => setStatus(r, 'Active') },
        { label: 'Archive', icon: 'archive', run: (r) => setStatus(r, 'Archived') },
        { label: 'Change category', icon: 'folder', run: (r) => { setNewCat(db.categories[0]?.id ?? ''); setCatFor(r); } },
      ]
    : [];

  return (
    <>
      <PageHeader
        title="Products"
        count={db.products.length}
        actions={canC && <Link to="/admin/products/new" className="btn btn-primary"><Icon name="plus" size={18} /> Add product</Link>}
      />
      <DataTable
        rows={db.products}
        columns={columns}
        rowId={(p) => p.id}
        noun={['product', 'products']}
        search={{ placeholder: 'Search by name or SKU', text: (p) => `${p.name} ${p.sku}` }}
        filters={[
          { key: 'cat', label: 'Category', options: db.categories.map((c) => ({ value: c.id, label: c.name })), test: (p, v) => p.categoryId === v },
          { key: 'status', label: 'Status', options: ['Draft', 'Active', 'Archived'].map((s) => ({ value: s, label: s })), test: (p, v) => p.status === v },
          { key: 'stock', label: 'Stock', options: ['In stock', 'Low stock', 'Out of stock'].map((s) => ({ value: s, label: s })), test: (p, v) => stockLabel(db, p.id) === v },
        ]}
        actions={actions}
        bulk={bulk}
        csv={(p) => ({ SKU: p.sku, Name: p.name, Category: catName(p.categoryId), 'Price (RM)': p.price.toFixed(2), 'Sale price (RM)': p.salePrice?.toFixed(2), Stock: stockOf(db, p.id)?.onHand, Status: p.status, Halal: p.halal ? 'Yes' : 'No' })}
        defaultSort={{ key: 'name', dir: 'asc' }}
        onRowOpen={(p) => `/admin/products/${p.id}`}
        empty={<EmptyState icon="box" title="No products yet" text="Add the first product to start selling." action={canC && <Link to="/admin/products/new" className="btn btn-primary btn-sm">Add product</Link>} />}
      />
      <FormModal
        show={!!catFor}
        title={`Change category for ${catFor?.length ?? 0} products`}
        onHide={() => setCatFor(null)}
        saving={false}
        submitLabel="Change category"
        onSubmit={() => {
          const ids = catFor!.map((p) => p.id);
          change((d) => ({ ...d, products: d.products.map((p) => (ids.includes(p.id) ? { ...p, categoryId: newCat } : p)) }), { action: 'Updated', entity: 'Product', entityId: ids.join(', '), summary: `${ids.length} moved to ${catName(newCat)}` });
          toast(`${ids.length} products moved to ${catName(newCat)}`);
          setCatFor(null);
        }}
      >
        <Form.Group controlId="bulk-cat">
          <Form.Label>New category</Form.Label>
          <Form.Select value={newCat} onChange={(e) => setNewCat(e.target.value)}>
            {db.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Form.Select>
        </Form.Group>
      </FormModal>
    </>
  );
}

// ───────────────────────────── Detail ─────────────────────────────
export function ProductDetail() {
  const { id } = useParams();
  const { db, me } = useAdmin();
  const nav = useNavigate();
  const del = useProductDelete();
  const p = db.products.find((x) => x.id === id);
  if (!p) return <NotFound />;
  const inv = stockOf(db, p.id);
  const orders = db.orders.filter((o) => o.items.some((i) => i.productId === p.id));
  const units = orders.filter((o) => o.fulfilmentStatus !== 'Cancelled').reduce((n, o) => n + o.items.filter((i) => i.productId === p.id).reduce((m, i) => m + i.qty, 0), 0);
  const history = db.activity.filter((a) => a.entity === 'Product' && a.entityId.split(', ').includes(p.id));
  const reviews = db.reviews.filter((r) => r.productId === p.id);
  return (
    <>
      <PageHeader
        back={{ to: '/admin/products', label: 'Products' }}
        title={p.name}
        sub={<><Chip>{p.status}</Chip> <span className="ms-2 tabular">{p.sku}</span></>}
        actions={
          <>
            {can(me?.role, 'products', 'U') && <Link to={`/admin/products/${p.id}/edit`} className="btn btn-primary"><Icon name="edit" size={18} /> Edit</Link>}
            {can(me?.role, 'products', 'D') && (
              <Button variant="outline-danger" onClick={async () => { const done = await del(p); if (done && p.status === 'Archived') nav('/admin/products'); }}>
                <Icon name={p.status === 'Archived' ? 'trash' : 'archive'} size={18} /> {p.status === 'Archived' ? 'Delete' : 'Archive'}
              </Button>
            )}
          </>
        }
      />
      <div className="adm-grid adm-grid-1-2">
        <Card>
          <div className="adm-detail-visual">{imageOf(p) ? <img src={p.images[0] ?? photosFor(p.slug)[0].src} alt={p.name} /> : <ProductVisual kind={p.visual} title={p.name} />}</div>
          <Facts items={[
            ['Price', p.salePrice ? <><span className="strike me-1">{rm(p.price)}</span>{rm(p.salePrice)}</> : rm(p.price)],
            ['Stock', inv ? <>{inv.onHand} on hand <Chip>{stockLabel(db, p.id)}</Chip></> : 'Not tracked'],
            ['Units sold', units.toLocaleString('en-MY')],
            ['Reviews', `${reviews.length} (${reviews.filter((r) => r.status === 'Pending').length} waiting)`],
          ]} />
        </Card>
        <Card>
          <Tabs defaultActiveKey="details" id="product-tabs" className="adm-tabs mb-3">
            <Tab eventKey="details" title="Details">
              <Facts items={[
                ['Category', db.categories.find((c) => c.id === p.categoryId)?.name ?? '—'],
                ['Size', p.size || '—'],
                ['Halal', p.halal ? 'Yes' : 'No'],
                ['Slug', <code key="s">{p.slug}</code>],
                ['Added', fmtDate(p.createdAt)],
              ]} />
              <h3 className="h6 mt-4">Description</h3>
              <p className="measure" style={{ whiteSpace: 'pre-line' }}>{p.description || '—'}</p>
              <h3 className="h6">Ingredients</h3>
              <p className="measure">{p.ingredients || '—'}</p>
              <h3 className="h6">Nutrient facts</h3>
              <p className="measure mb-0">{p.nutrients || '—'}</p>
            </Tab>
            <Tab eventKey="history" title="History">
              <ul className="adm-timeline list-unstyled mb-0">
                {[...history.map((h) => ({ at: h.at, text: `${h.action}: ${h.summary}`, by: db.users.find((u) => u.id === h.userId)?.name ?? 'System' })),
                  ...(inv?.adjustments ?? []).map((a) => ({ at: a.at, text: `Stock ${a.type.toLowerCase()} ${a.qty > 0 ? '+' : ''}${a.qty}${a.note ? `: ${a.note}` : ''}`, by: db.users.find((u) => u.id === a.by)?.name ?? a.by })),
                  { at: p.createdAt, text: 'Product added', by: '' }]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .map((e, i) => (
                    <li key={i}>
                      <span className="small text-muted-2">{fmtDateTime(e.at)}{e.by && ` · ${e.by}`}</span>
                      <span>{e.text}</span>
                    </li>
                  ))}
              </ul>
            </Tab>
          </Tabs>
        </Card>
      </div>
    </>
  );
}

// ───────────────────────────── Form ─────────────────────────────
type PF = {
  name: string; categoryId: string; price: number | ''; salePrice: number | ''; sku: string; size: string; description: string;
  ingredients: string; nutrients: string; halal: boolean; images: string[]; visual: VisualKind; status: ProductStatus;
};
const blank = (cat: string): PF => ({ name: '', categoryId: cat, price: '', salePrice: '', sku: '', size: '', description: '', ingredients: '', nutrients: '', halal: true, images: [], visual: 'juice', status: 'Draft' });

export function ProductForm() {
  const { id } = useParams();
  const { db, save, change, toast } = useAdmin();
  const nav = useNavigate();
  const existing = id ? db.products.find((p) => p.id === id) : undefined;
  const { saving, run } = useSaving();
  const [imgErr, setImgErr] = useState<string | null>(null);
  const initial: PF = existing
    ? { ...existing, salePrice: existing.salePrice ?? '', price: existing.price }
    : blank(db.categories[0]?.id ?? '');
  const f = useForm<PF>(initial, {
    name: req('a product name'),
    categoryId: req('a category'),
    price: money('a price'),
    sku: (v) => (!v ? 'Enter a SKU.' : db.products.some((p) => p.sku.toLowerCase() === String(v).toLowerCase() && p.id !== existing?.id) ? 'Another product already uses this SKU.' : null),
    salePrice: (v, all) => (v === '' ? null : Number(v) < 0 ? 'Sale price can’t be below 0.' : all.price !== '' && Number(v) >= Number(all.price) ? 'Sale price must be lower than the price.' : null),
  });
  useUnsavedGuard(f.dirty && !saving);
  if (id && !existing) return <NotFound />;

  const write = (then: 'view' | 'another') => {
    if (!f.validateAll()) return;
    run(() => {
      const v = f.values;
      const pid = existing?.id ?? uid('p');
      const rec: AdminProduct = {
        id: pid,
        name: v.name.trim(),
        slug: existing?.slug ?? (slugify(v.name) || pid),
        categoryId: v.categoryId,
        price: Number(v.price),
        salePrice: v.salePrice === '' ? undefined : Number(v.salePrice),
        sku: v.sku.trim().toUpperCase(),
        size: v.size.trim(),
        description: v.description.trim(),
        ingredients: v.ingredients.trim(),
        nutrients: v.nutrients.trim(),
        halal: v.halal,
        images: v.images,
        visual: v.visual,
        status: v.status,
        createdAt: existing?.createdAt ?? iso(Date.now()),
      };
      save('products', rec);
      if (!existing) change((d) => ({ ...d, inventory: [{ id: pid, productId: pid, onHand: 0, reorderLevel: 20, adjustments: [] }, ...d.inventory] }));
      toast(existing ? `${rec.name} saved` : `${rec.name} added`);
      if (then === 'another') {
        f.reset(blank(v.categoryId));
        window.scrollTo(0, 0);
        document.getElementById('f-name')?.focus();
      } else {
        f.reset(f.values);
        window.setTimeout(() => nav(`/admin/products/${pid}`));
      }
    });
  };

  const addImages = async (e: ChangeEvent<HTMLInputElement>) => {
    setImgErr(null);
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    try {
      const urls = await Promise.all(files.map(readImage));
      f.set('images', [...f.values.images, ...urls].slice(0, 4));
    } catch (er) {
      setImgErr((er as Error).message);
    }
  };

  return (
    <>
      <PageHeader back={existing ? { to: `/admin/products/${existing.id}`, label: existing.name } : { to: '/admin/products', label: 'Products' }} title={existing ? `Edit ${existing.name}` : 'Add product'} sub="Fields marked * are required." />
      <Form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); write('view'); }} className="adm-form">
        <div className="adm-grid adm-grid-2-1">
          <div>
            <Card title="Basics">
              <div className="row">
                <Field f={f} name="name" label="Name" required className="col-12" />
                <Field f={f} name="categoryId" label="Category" as="select" required options={db.categories.map((c) => ({ value: c.id, label: c.name }))} className="col-xl-6" />
                <Field f={f} name="sku" label="SKU" required help="Unique code, e.g. RV-FB-016" className="col-xl-6" />
                <Field f={f} name="price" label="Price" type="number" min={0} step="0.1" prefix="RM" required className="col-xl-6" />
                <Field f={f} name="salePrice" label="Sale price" type="number" min={0} step="0.1" prefix="RM" help="Leave empty when not on sale" className="col-xl-6" />
                <Field f={f} name="size" label="Size or volume" placeholder="e.g. 250 ml" className="col-xl-6" />
              </div>
            </Card>
            <Card title="Description and facts" className="mt-4">
              <Field f={f} name="description" label="Description" as="textarea" rows={5} />
              <Field f={f} name="ingredients" label="Ingredients" as="textarea" rows={3} />
              <Field f={f} name="nutrients" label="Nutrient facts" as="textarea" rows={3} help="Only facts from the lab sheet. Don’t add health claims." />
            </Card>
          </div>
          <div>
            <Card title="Status">
              <Field f={f} name="status" label="Status" as="select" options={['Draft', 'Active', 'Archived'].map((s) => ({ value: s, label: s }))} help="Only Active products show on the shop." />
              <Form.Check type="switch" id="f-halal" label="Halal ingredients" checked={f.values.halal} onChange={(e) => f.set('halal', e.target.checked)} />
            </Card>
            <Card title="Images" className="mt-4">
              <div className="adm-images">
                {f.values.images.map((src, i) => (
                  <div key={i} className="adm-image">
                    <img src={src} alt={`Image ${i + 1}`} />
                    <button type="button" className="btn btn-icon" aria-label={`Remove image ${i + 1}`} onClick={() => f.set('images', f.values.images.filter((_, k) => k !== i))}><Icon name="close" size={16} /></button>
                  </div>
                ))}
              </div>
              <Form.Group controlId="f-images" className="mb-3">
                <Form.Label className="btn btn-outline-dark btn-sm mb-0"><Icon name="upload" size={16} /> Add images</Form.Label>
                <Form.Control type="file" accept="image/*" multiple onChange={addImages} className="visually-hidden" aria-describedby="img-help" />
                <Form.Text id="img-help" className="d-block text-muted-2">From this computer only, up to 4, each under 400 KB.</Form.Text>
                {imgErr && <div className="small text-action mt-1" role="alert">{imgErr}</div>}
              </Form.Group>
              <Form.Group controlId="f-visual">
                <Form.Label>Pack illustration</Form.Label>
                <Form.Select value={f.values.visual} onChange={(e) => f.set('visual', e.target.value as VisualKind)}>
                  {VISUALS.map((v) => <option key={v} value={v}>{v[0].toUpperCase() + v.slice(1)}</option>)}
                </Form.Select>
                <Form.Text className="text-muted-2">Shown when there is no image.</Form.Text>
              </Form.Group>
              <div className="adm-detail-visual mt-3 mb-0"><ProductVisual kind={f.values.visual} title="Pack preview" /></div>
            </Card>
          </div>
        </div>
        <SaveBar saving={saving} dirty={f.dirty} onCancel={() => nav(existing ? `/admin/products/${existing.id}` : '/admin/products')} addAnother={existing ? undefined : () => write('another')} label={existing ? 'Save changes' : 'Add product'} />
      </Form>
    </>
  );
}
