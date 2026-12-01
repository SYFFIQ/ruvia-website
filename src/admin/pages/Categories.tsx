// 2. Categories: list with product counts, modal form, reorder, guarded delete.
import { useState } from 'react';
import { Form, Modal } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { can } from '../perms';
import { slugify } from '../seed';
import type { Category } from '../types';
import { Button, DataTable, EmptyState, Field, FormModal, PageHeader, req, useConfirm, useForm, useSaving, type Column, type RowAction } from '../ui';

type CF = { name: string; slug: string; description: string };

export default function Categories() {
  const { db, me, save, remove, change, toast } = useAdmin();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [moving, setMoving] = useState<{ cat: Category; to: string } | null>(null);
  const canC = can(me?.role, 'categories', 'C');
  const canU = can(me?.role, 'categories', 'U');
  const canD = can(me?.role, 'categories', 'D');
  const sorted = [...db.categories].sort((a, b) => a.order - b.order);
  const count = (id: string) => db.products.filter((p) => p.categoryId === id).length;

  const move = (c: Category, dir: -1 | 1) => {
    const i = sorted.findIndex((x) => x.id === c.id);
    const other = sorted[i + dir];
    if (!other) return;
    change((d) => ({ ...d, categories: d.categories.map((x) => (x.id === c.id ? { ...x, order: other.order } : x.id === other.id ? { ...x, order: c.order } : x)) }), {
      action: 'Updated', entity: 'Category', entityId: c.id, summary: `${c.name} moved ${dir < 0 ? 'up' : 'down'}`,
    });
  };

  const del = async (c: Category) => {
    const n = count(c.id);
    if (n) return setMoving({ cat: c, to: sorted.find((x) => x.id !== c.id)?.id ?? '' });
    if (await confirm({ title: `Delete ${c.name}?`, body: <p className="mb-0">It has no products. You can undo for 5 seconds.</p>, confirm: 'Delete category', danger: true })) remove('categories', c.id, c.name);
  };

  const columns: Column<Category>[] = [
    { key: 'order', label: 'Order', render: (c) => {
      const i = sorted.findIndex((x) => x.id === c.id);
      return canU ? (
        <span className="d-inline-flex gap-1 align-items-center">
          <span className="tabular me-1">{i + 1}</span>
          <button type="button" className="btn btn-icon btn-icon-sm" aria-label={`Move ${c.name} up`} disabled={i === 0} onClick={() => move(c, -1)}><Icon name="arrowUp" size={16} /></button>
          <button type="button" className="btn btn-icon btn-icon-sm" aria-label={`Move ${c.name} down`} disabled={i === sorted.length - 1} onClick={() => move(c, 1)}><Icon name="arrowDown" size={16} /></button>
        </span>
      ) : <span className="tabular">{i + 1}</span>;
    }, sort: (c) => c.order },
    { key: 'name', label: 'Name', render: (c) => c.name, sort: (c) => c.name, mobile: 'title' },
    { key: 'slug', label: 'Slug', render: (c) => <code>{c.slug}</code>, hideBelow: 'lg' },
    { key: 'desc', label: 'Description', render: (c) => <span className="small text-muted-2 adm-clamp">{c.description}</span>, hideBelow: 'xl' },
    { key: 'count', label: 'Products', align: 'end', render: (c) => <Link to={`/admin/products?cat=${c.id}`} className="tabular">{count(c.id)}</Link>, sort: (c) => count(c.id) },
  ];
  const actions: RowAction<Category>[] = [
    { label: 'Edit', icon: 'edit', inline: true, run: (c) => setEditing(c), show: () => canU },
    { label: 'View products', icon: 'box', to: (c) => `/admin/products?cat=${c.id}` },
    { label: 'Delete', icon: 'trash', danger: true, run: (c) => void del(c), show: () => canD },
  ];

  return (
    <>
      <PageHeader title="Categories" count={db.categories.length} actions={canC && <Button onClick={() => setEditing('new')}><Icon name="plus" size={18} /> Add category</Button>} />
      <DataTable
        rows={sorted}
        columns={columns}
        rowId={(c) => c.id}
        noun={['category', 'categories']}
        search={{ placeholder: 'Search categories', text: (c) => `${c.name} ${c.slug}` }}
        actions={actions}
        csv={(c) => ({ Order: c.order, Name: c.name, Slug: c.slug, Products: count(c.id) })}
        defaultSort={{ key: 'order', dir: 'asc' }}
        empty={<EmptyState icon="folder" title="No categories yet" action={canC && <Button size="sm" onClick={() => setEditing('new')}>Add category</Button>} />}
      />
      {editing && (
        <CategoryForm
          cat={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(rec, again) => {
            save('categories', rec);
            toast(`${rec.name} saved`);
            if (!again) setEditing(null);
          }}
          nextOrder={Math.max(0, ...db.categories.map((c) => c.order)) + 1}
        />
      )}
      <Modal show={!!moving} onHide={() => setMoving(null)} centered fullscreen="sm-down">
        {moving && (
          <>
            <Modal.Header closeButton><Modal.Title className="h5">{moving.cat.name} still has products</Modal.Title></Modal.Header>
            <Modal.Body>
              <p>A category can’t be deleted while products use it. Move its {count(moving.cat.id)} products to another category first.</p>
              <Form.Group controlId="move-to">
                <Form.Label>Move products to</Form.Label>
                <Form.Select value={moving.to} onChange={(e) => setMoving({ ...moving, to: e.target.value })}>
                  {sorted.filter((c) => c.id !== moving.cat.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Form.Select>
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="outline-dark" onClick={() => setMoving(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={() => {
                  const { cat, to } = moving;
                  const n = count(cat.id);
                  change((d) => ({ ...d, products: d.products.map((p) => (p.categoryId === cat.id ? { ...p, categoryId: to } : p)) }), { action: 'Updated', entity: 'Product', entityId: cat.id, summary: `${n} products moved from ${cat.name}` });
                  remove('categories', cat.id, cat.name);
                  setMoving(null);
                }}
              >
                Move products and delete
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </>
  );
}

function CategoryForm({ cat, onClose, onSave, nextOrder }: { cat: Category | null; onClose: () => void; onSave: (c: Category, again: boolean) => void; nextOrder: number }) {
  const { db } = useAdmin();
  const { saving, run } = useSaving();
  const f = useForm<CF>(cat ? { name: cat.name, slug: cat.slug, description: cat.description } : { name: '', slug: '', description: '' }, {
    name: req('a name'),
    slug: (v) => (v && !/^[a-z0-9-]+$/.test(String(v)) ? 'Use lower-case letters, numbers and dashes.' : db.categories.some((c) => c.slug === v && c.id !== cat?.id) ? 'Another category uses this slug.' : null),
  });
  const submit = (again: boolean) => {
    if (!f.validateAll()) return;
    run(() => {
      const slug = f.values.slug || slugify(f.values.name);
      onSave({ id: cat?.id ?? (slug || uid('cat')), name: f.values.name.trim(), slug, description: f.values.description.trim(), order: cat?.order ?? nextOrder }, again);
      if (again) f.reset({ name: '', slug: '', description: '' });
    });
  };
  return (
    <FormModal show title={cat ? `Edit ${cat.name}` : 'Add category'} onHide={onClose} onSubmit={() => submit(false)} saving={saving} addAnother={cat ? undefined : () => submit(true)}>
      <Field f={f} name="name" label="Name" required />
      <Field f={f} name="slug" label="Slug" help="Used in links. Leave empty to make one from the name." placeholder={slugify(f.values.name)} />
      <Field f={f} name="description" label="Description" as="textarea" rows={3} />
    </FormModal>
  );
}
