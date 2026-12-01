// FR-R1: staff sign-in. Passwords are checked by the API; the session is an HttpOnly cookie.
import { useState, type FormEvent } from 'react';
import { Alert, Form } from 'react-bootstrap';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { GacMark } from '../../components/Icons';
import { useAdmin } from '../db';
import { Icon } from '../icons';
import { ROLE_LABEL } from '../perms';
import { STOREFRONT } from '../Layout';
import { STAFF } from '../../data/staff';
import { Button } from '../ui';

const JOBS: Record<string, string> = {
  super: 'Everything, plus admin users, roles and settings',
  product: 'Products, categories, inventory and recipes',
  marketing: 'Vouchers, lucky draw, banners and reviews',
  support: 'Orders, customers and returns',
};

export default function Login() {
  const { me, phase, signIn } = useAdmin();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [emailV, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = params.get('next') || '/admin';
  if (me && phase === 'ready') return <Navigate to={next.startsWith('/admin') ? next : '/admin'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!emailV.trim() || !pw) return setErr('Enter your staff email and password.');
    setBusy(true);
    const problem = await signIn(emailV, pw);
    setBusy(false);
    if (problem) return setErr(problem);
    nav(next.startsWith('/admin') ? next : '/admin', { replace: true });
  };
  const fill = (email: string) => {
    setEmail(email);
    setErr(null);
    document.getElementById('login-pw')?.focus();
  };

  return (
    <main className="adm-login">
      <div className="adm-login-card">
        <div className="d-flex align-items-center gap-2 mb-4">
          <GacMark width={36} height={36} />
          <span className="adm-wordmark fs-5">Ruvia <span>Admin</span></span>
        </div>
        <h1 className="h3">Sign in</h1>
        <p className="text-muted-2">For Ruvia staff. Each role sees different screens.</p>
        {err && <Alert variant="danger" className="adm-alert" role="alert">{err}</Alert>}
        <Form noValidate onSubmit={submit}>
          <Form.Group className="mb-3" controlId="login-email">
            <Form.Label>Email</Form.Label>
            <Form.Control type="email" autoComplete="username" value={emailV} onChange={(e) => setEmail(e.target.value)} />
          </Form.Group>
          <Form.Group className="mb-4" controlId="login-pw">
            <Form.Label>Password</Form.Label>
            <Form.Control type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </Form.Group>
          <Button type="submit" className="w-100" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        </Form>
        <h2 className="h6 mt-5 mb-1">Starting staff accounts</h2>
        <p className="small text-muted-2 mb-2">The first password for each is the one set as <code>ADMIN_SEED_PASSWORD</code> in Netlify. Change it after you sign in.</p>
        <ul className="list-unstyled adm-demo-logins mb-0">
          {STAFF.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => fill(u.email)} aria-label={`Use the ${ROLE_LABEL[u.role]} email, ${u.name}`}>
                <span className="min-w-0">
                  <span className="d-block fw-semibold">{ROLE_LABEL[u.role]} · {u.name.split(' ').slice(0, 2).join(' ')}</span>
                  <span className="d-block small text-muted-2">{u.email}</span>
                  <span className="d-block small text-muted-2">{JOBS[u.role]}</span>
                </span>
                <Icon name="chevronRight" size={18} className="flex-shrink-0" />
              </button>
            </li>
          ))}
        </ul>
        <p className="small mt-4 mb-0">
          <a href={STOREFRONT}>Back to the shop</a>
        </p>
      </div>
    </main>
  );
}
