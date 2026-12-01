// 10. Admin users and roles (Super Admin only).
// Nobody can delete their own account or the last Super Admin (the API checks too).
// Passwords are set here and stored hashed by the API; they're never shown again.
import { useState } from 'react';

import { uid, useAdmin } from '../db';
import { Icon } from '../icons';
import { NAV, ROLE_LABEL, rights } from '../perms';
import type { AdminUser, Role } from '../types';
import { Button, Card, Chip, DataTable, EmptyState, Field, FormModal, PageHeader, email, fmtDateTime, req, useConfirm, useForm, useSaving, type Column, type RowAction } from '../ui';

const ROLES = Object.keys(ROLE_LABEL) as Role[];

export default function Users() {
  const { db, me, change, remove, toast } = useAdmin();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null);
  const [pwFor, setPwFor] = useState<AdminUser | null>(null);
  const supers = db.users.filter((u) => u.role === 'super' && u.status === 'Active');
  const isLastSuper = (u: AdminUser) => u.role === 'super' && u.status === 'Active' && supers.length === 1;

  const setStatus = (u: AdminUser, status: AdminUser['status']) => {
    change((d) => ({ ...d, users: d.users.map((x) => (x.id === u.id ? { ...x, status } : x)) }), { action: 'Updated', entity: 'Admin user', entityId: u.id, summary: `${u.name}: ${status.toLowerCase()}` });
    toast(`${u.name} ${status === 'Active' ? 'is active' : 'deactivated'}`);
  };
  const del = async (u: AdminUser) => {
    if (u.id === me?.id || isLastSuper(u)) {
      await confirm({ title: 'This account can’t be deleted', body: <p className="mb-0">{u.id === me?.id ? 'You can’t delete your own account.' : 'It’s the last active Super Admin. Make someone else a Super Admin first.'}</p>, confirm: 'OK' });
      return;
    }
    if (await confirm({ title: `Delete ${u.name}?`, body: <p className="mb-0">They lose access straight away. Their entries in the Activity log stay. You can undo for 5 seconds.</p>, confirm: 'Delete admin user', danger: true })) remove('users', u.id, u.name);
  };

  const columns: Column<AdminUser>[] = [
    { key: 'name', label: 'Name', render: (u) => <>{u.name}{u.id === me?.id && <span className="small text-muted-2"> (you)</span>}</>, sort: (u) => u.name, mobile: 'title' },
    { key: 'email', label: 'Email', render: (u) => <span className="small">{u.email}</span>, hideBelow: 'lg' },
    { key: 'role', label: 'Role', render: (u) => ROLE_LABEL[u.role], sort: (u) => ROLE_LABEL[u.role] },
    { key: 'status', label: 'Status', render: (u) => <><Chip tone={u.status === 'Invited' ? 'neutral' : undefined}>{u.status}</Chip>{!u.hasPassword && <span className="small text-muted-2 ms-2">No password yet</span>}</>, sort: (u) => u.status },
    { key: 'last', label: 'Last sign-in', render: (u) => <span className="small">{fmtDateTime(u.lastSignIn)}</span>, sort: (u) => u.lastSignIn ?? '', hideBelow: 'xl' },
  ];
  const actions: RowAction<AdminUser>[] = [
    { label: 'Edit', icon: 'edit', inline: true, run: (u) => setEditing(u) },
    { label: 'Mark invite accepted', icon: 'check', run: (u) => setStatus(u, 'Active'), show: (u) => u.status === 'Invited' },
    { label: 'Reactivate', icon: 'check', run: (u) => setStatus(u, 'Active'), show: (u) => u.status === 'Deactivated' },
    { label: 'Deactivate', icon: 'lock', run: (u) => setStatus(u, 'Deactivated'), show: (u) => u.status === 'Active' && u.id !== me?.id && !isLastSuper(u) },
    { label: 'Set password', icon: 'lock', run: (u) => setPwFor(u) },
    { label: 'Delete', icon: 'trash', danger: true, run: (u) => void del(u) },
  ];

  return (
    <>
      <PageHeader title="Admin users" count={db.users.length} sub="Each role decides which sidebar items show and which buttons work." actions={<Button onClick={() => setEditing('new')}><Icon name="plus" size={18} /> Invite admin</Button>} />
      <DataTable
        rows={db.users}
        columns={columns}
        rowId={(u) => u.id}
        noun={['admin user', 'admin users']}
        search={{ placeholder: 'Search by name or email', text: (u) => `${u.name} ${u.email}` }}
        filters={[{ key: 'role', label: 'Role', options: ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })), test: (u, v) => u.role === v }]}
        actions={actions}
        defaultSort={{ key: 'role', dir: 'asc' }}
        empty={<EmptyState icon="shield" title="No admin users" />}
      />
      <Card title="What each role can do" className="mt-4" bodyClass="p-0">
        <div className="table-responsive">
          <table className="table align-middle adm-table adm-matrix mb-0">
            <caption className="px-3 small">C = create, R = read, U = update, D = delete, — = hidden. Orders are never deleted; U covers cancelling.</caption>
            <thead><tr><th scope="col">Screen</th>{ROLES.map((r) => <th key={r} scope="col">{ROLE_LABEL[r]}</th>)}</tr></thead>
            <tbody>
              {NAV.flatMap((g) => g.items).map((i) => (
                <tr key={i.id}>
                  <th scope="row" className="fw-normal">{i.label}</th>
                  {ROLES.map((r) => <td key={r} className="tabular">{rights(r, i.id) || '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {editing && <UserForm u={editing === 'new' ? null : editing} onClose={() => setEditing(null)} lastSuper={editing !== 'new' && isLastSuper(editing)} />}
      {pwFor && <PasswordForm u={pwFor} self={pwFor.id === me?.id} onClose={() => setPwFor(null)} />}
    </>
  );
}

type UF = { name: string; email: string; role: Role };
function UserForm({ u, onClose, lastSuper }: { u: AdminUser | null; onClose: () => void; lastSuper: boolean }) {
  const { db, me, save, toast } = useAdmin();
  const { saving, run } = useSaving();
  const f = useForm<UF>(u ? { name: u.name, email: u.email, role: u.role } : { name: '', email: '', role: 'support' }, {
    name: req('a name'),
    email: (v) => email(v) ?? (db.users.some((x) => x.email.toLowerCase() === String(v).toLowerCase() && x.id !== u?.id) ? 'Another admin uses this email.' : null),
    role: (v) => ((lastSuper || u?.id === me?.id) && u?.role === 'super' && v !== 'super' ? 'Keep this account a Super Admin: there must always be one, and you can’t lower your own role.' : null),
  });
  const submit = () => {
    if (!f.validateAll()) return;
    run(() => {
      const rec: AdminUser = u ? { ...u, ...f.values, name: f.values.name.trim(), email: f.values.email.trim() } : { id: uid('u'), name: f.values.name.trim(), email: f.values.email.trim(), role: f.values.role, status: 'Invited' };
      save('users', rec, `${rec.name} (${ROLE_LABEL[rec.role]})`);
      toast(u ? `${rec.name} saved` : `${rec.name} added. Set their password, then mark the invite accepted.`);
      onClose();
    });
  };
  return (
    <FormModal show title={u ? `Edit ${u.name}` : 'Invite admin'} onHide={onClose} onSubmit={submit} saving={saving} submitLabel={u ? 'Save' : 'Save invite'}>
      <Field f={f} name="name" label="Name" required />
      <Field f={f} name="email" label="Email" type="email" required />
      <Field f={f} name="role" label="Role" as="select" options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
      {!u && <p className="small text-muted-2 mb-0">The new admin shows as Invited. No email is sent: set their password from the list, tell them in person, then mark the invite accepted.</p>}
    </FormModal>
  );
}

type PF = { current: string; password: string; again: string };
/** Sets a password. Changing your own needs your current one. */
export function PasswordForm({ u, self, onClose }: { u: AdminUser; self: boolean; onClose: () => void }) {
  const { setPassword, toast } = useAdmin();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const f = useForm<PF>({ current: '', password: '', again: '' }, {
    current: (v) => (self && !v ? 'Enter your current password.' : null),
    password: (v) => (String(v).length < 8 ? 'Use at least 8 characters.' : null),
    again: (v, all) => (v !== all.password ? 'The two passwords don’t match.' : null),
  });
  const submit = async () => {
    if (!f.validateAll()) return;
    setSaving(true);
    setError(null);
    try {
      await setPassword(u.id, f.values.password, self ? f.values.current : undefined);
      toast(self ? 'Your password is changed' : `Password set for ${u.name}`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The password wasn’t saved.');
      setSaving(false);
    }
  };
  return (
    <FormModal show title={self ? 'Change your password' : `Set a password for ${u.name}`} onHide={onClose} onSubmit={() => void submit()} saving={saving} submitLabel="Save password">
      {error && <div className="alert alert-danger small" role="alert">{error}</div>}
      {self && <Field f={f} name="current" label="Current password" type="password" required />}
      <Field f={f} name="password" label="New password" type="password" required help="At least 8 characters." />
      <Field f={f} name="again" label="New password again" type="password" required />
      {!self && <p className="small text-muted-2 mb-0">This signs them out everywhere; they sign in again with the new password.</p>}
    </FormModal>
  );
}
