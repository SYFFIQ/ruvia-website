import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Form from 'react-bootstrap/Form';
import InputGroup from 'react-bootstrap/InputGroup';
import { useUI } from '../state/store';
import { ADMIN_URL } from '../data/staff';
import { problem } from '../lib/api';
import { Btn } from '../components/Btn';
import { IconCheck, IconEye } from '../components/Icons';

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
const LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

function Password({ id, value, onChange, minLength, describedBy }: { id: string; value: string; onChange: (v: string) => void; minLength?: number; describedBy?: string }) {
  const [show, setShow] = useState(false);
  return (
    <InputGroup hasValidation>
      <Form.Control id={id} type={show ? 'text' : 'password'} required minLength={minLength} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={minLength ? 'new-password' : 'current-password'} aria-describedby={describedBy} />
      <button type="button" className="btn btn-ghost" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
        <IconEye width={18} />
      </button>
      <Form.Control.Feedback type="invalid">{minLength ? `Use at least ${minLength} characters.` : 'Enter your password.'}</Form.Control.Feedback>
    </InputGroup>
  );
}

export default function Login() {
  const { signIn, register: createAccount, toast } = useUI();
  const nav = useNavigate();
  const [loginValid, setLoginValid] = useState(false);
  const [regValid, setRegValid] = useState(false);
  const [lp, setLp] = useState('');
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [regErr, setRegErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<'login' | 'register' | null>(null);
  const [rp, setRp] = useState('');
  const s = strength(rp);

  const login = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginValid(true);
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.querySelector<HTMLElement>(':invalid')?.focus();
      return;
    }
    const email = (e.currentTarget.elements.namedItem('login-email') as HTMLInputElement).value;
    setBusy('login');
    setLoginErr(null);
    try {
      const r = await signIn(email, lp);
      if (r.staff) {
        // Staff logins open Ruvia Admin, already signed in.
        toast('Opening Ruvia Admin…', 'info');
        window.location.href = `${ADMIN_URL}#/admin`;
        return;
      }
      toast('Welcome back.');
      nav('/account');
    } catch (x) {
      setLoginErr(problem(x));
      document.getElementById('login-pw')?.focus();
    } finally {
      setBusy(null);
    }
  };
  const register = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setRegValid(true);
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.querySelector<HTMLElement>(':invalid')?.focus();
      return;
    }
    const f = e.currentTarget.elements;
    const value = (name: string) => (f.namedItem(name) as HTMLInputElement).value;
    setBusy('register');
    setRegErr(null);
    try {
      await createAccount({ name: value('reg-name'), email: value('reg-email'), phone: value('reg-phone'), password: rp });
      toast('Account created. 50 welcome points added.');
      nav('/account');
    } catch (x) {
      setRegErr(problem(x));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="page-top container pb-5" style={{ maxWidth: 1080 }}>
      <div className="text-center mb-4">
        <h1>Welcome to Ruvia</h1>
        <p className="lead mx-auto mt-2">Log in to track orders and see your rewards, or join Rewards for free.</p>
      </div>
      <div className="row g-3 g-lg-4">
        <div className="col-lg-6">
          <div className="panel h-100">
            <h2 className="h3 mb-3">Log in</h2>
            <Form noValidate validated={loginValid} onSubmit={login}>
              {loginErr && <div className="alert alert-danger small" role="alert">{loginErr}</div>}
              <Form.Group className="mb-3" controlId="login-email">
                <Form.Label>Email</Form.Label>
                <Form.Control name="login-email" type="email" inputMode="email" required autoComplete="email" />
                <Form.Control.Feedback type="invalid">Enter the email you signed up with.</Form.Control.Feedback>
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label htmlFor="login-pw">Password</Form.Label>
                <Password id="login-pw" value={lp} onChange={setLp} />
              </Form.Group>
              <p className="small text-muted-2 mb-3">Forgot your password? <Link to="/help#contact">Contact us</Link> and we’ll reset it.</p>
              <Btn type="submit" size="lg" className="w-100" disabled={busy === 'login'}>{busy === 'login' ? 'Logging in…' : 'Log in'}</Btn>
            </Form>
            <p className="text-center small mt-3 mb-0">
              Just checking out? <Link to="/checkout">Continue as guest</Link>
            </p>
            <p className="text-center small text-muted-2 mt-2 mb-0">
              Ruvia staff: log in here with your staff email to open <a href={`${ADMIN_URL}#/admin/login`}>Ruvia Admin</a>.
            </p>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="panel h-100">
            <h2 className="h3 mb-3">Create an account</h2>
            <ul className="list-unstyled small mb-3">
              {['50 welcome points, then a point for every RM 1', 'Member-only promotions and the monthly lucky draw', 'Real-time order tracking and saved addresses'].map((t) => (
                <li key={t} className="d-flex gap-2 mb-1"><IconCheck width={16} className="text-success-ink flex-shrink-0 mt-1" /> {t}</li>
              ))}
            </ul>
            <Form noValidate validated={regValid} onSubmit={register}>
              <Form.Group className="mb-3" controlId="reg-name">
                <Form.Label>Full name</Form.Label>
                <Form.Control name="reg-name" required autoComplete="name" />
                <Form.Control.Feedback type="invalid">Enter your name.</Form.Control.Feedback>
              </Form.Group>
              <div className="row g-3 mb-3">
                <Form.Group className="col-sm-6" controlId="reg-email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control name="reg-email" type="email" inputMode="email" required autoComplete="email" />
                  <Form.Control.Feedback type="invalid">Enter a valid email.</Form.Control.Feedback>
                </Form.Group>
                <Form.Group className="col-sm-6" controlId="reg-phone">
                  <Form.Label>Mobile number <span className="text-muted-2 fw-normal">(optional)</span></Form.Label>
                  <Form.Control name="reg-phone" type="tel" inputMode="tel" placeholder="012 345 6789" autoComplete="tel" />
                </Form.Group>
              </div>
              <Form.Group className="mb-2">
                <Form.Label htmlFor="reg-pw">Password</Form.Label>
                <Password id="reg-pw" value={rp} onChange={setRp} minLength={8} describedBy="pw-strength" />
              </Form.Group>
              <div id="pw-strength" className="pw-meter mb-3" aria-live="polite">
                <div className="d-flex gap-1">
                  {[0, 1, 2, 3].map((i) => <span key={i} className={i < s ? `on-${s}` : ''} />)}
                </div>
                <span className="small text-muted-2">{rp ? LABELS[s] : 'At least 8 characters'}</span>
              </div>
              {regErr && <div className="alert alert-danger small" role="alert">{regErr}</div>}
              <p className="small text-muted-2 mb-3">Every account is a Ruvia Rewards member. By creating one you agree to our <Link to="/help#privacy">Privacy Policy</Link> (PDPA 2010).</p>
              <Btn type="submit" size="lg" className="w-100" disabled={busy === 'register'}>{busy === 'register' ? 'Creating account…' : 'Create account'}</Btn>
            </Form>
          </div>
        </div>
      </div>
    </section>
  );
}
