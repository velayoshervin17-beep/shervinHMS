import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { Field, Icon } from '../ui';

const STEPS = [
  ['steth', '1. Choose a department', 'Pick a physician, or take the first one who is free.'],
  ['cal', '2. Pick a date and time', 'Only free times on the physician’s schedule are shown.'],
  ['check', '3. Fill in your details', 'The front desk confirms your booking. You register as a patient when you arrive.'],
];

export function Home() {
  return (
    <div className="wrap">
      <section className="hero">
        <h1>Book a doctor’s appointment in a few minutes</h1>
        <p className="sub">Choose a department, a physician and a free time. You do not need an account, and you get a reference number right away.</p>
        <div className="row"><Link className="btn a lg" to="/book">Book an appointment</Link></div>
      </section>
      <section className="grid3" aria-label="How booking works">
        {STEPS.map(([icon, title, body]) => <div key={title} className="card cp col"><span className="ic navy"><Icon n={icon} s /></span><h2 className="h2">{title}</h2><p className="sub">{body}</p></div>)}
      </section>
    </div>
  );
}

export function Login() {
  const auth = useAuth();
  const [v, setV] = useState({ email: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = k => e => setV({ ...v, [k]: e.target.value });

  const submit = async e => {
    e.preventDefault();
    if (!v.email.trim() || !v.password) return setErr('Enter your email and password.');
    setBusy(true); setErr('');
    try { await auth.login(v.email.trim(), v.password); }
    catch (x) { setErr(x.message); setV(s => ({ ...s, password: '' })); setBusy(false); }
  };
  return (
    <div className="login">
      <form className="card cp col" onSubmit={submit} noValidate>
        <div><h1 className="h1">Sign in</h1><p className="sub">Use your hospital staff account.</p></div>
        {auth.ended === 'expired' && !err && <div className="al warn" role="status">Your session ended. Sign in again to go back to your page.</div>}
        {err && <div className="al bad" role="alert">{err}</div>}
        <Field label="Email"><input className="in" type="email" aria-label="Email" autoComplete="username" autoFocus value={v.email} onChange={set('email')} /></Field>
        <Field label="Password"><input className="in" type="password" aria-label="Password" autoComplete="current-password" value={v.password} onChange={set('password')} /></Field>
        <button className="btn a lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

// Shown instead of every other page while the account still has the default password.
export function ChangePassword() {
  const { user, changePassword, logout } = useAuth();
  const [v, setV] = useState({ current: '', next: '', again: '' }); const [err, setErr] = useState({}); const [busy, setBusy] = useState(false);
  const set = k => e => setV({ ...v, [k]: e.target.value });

  const submit = async e => {
    e.preventDefault();
    const x = {};
    if (!v.current) x.current = 'Required';
    if (v.next.length < 8) x.next = 'Use at least 8 characters';
    else if (v.next === v.current) x.next = 'Choose a different password';
    if (v.again !== v.next) x.again = 'The passwords do not match';
    setErr(x); if (Object.keys(x).length) return;
    setBusy(true);
    try { await changePassword(v.current, v.next); }
    catch (error) { setErr({ form: error.message }); setBusy(false); }
  };
  const box = (k, autoComplete, autoFocus) => <input className="in" type="password" autoComplete={autoComplete} autoFocus={autoFocus} value={v[k]} onChange={set(k)} />;
  return (
    <div className="login">
      <form className="card cp col" onSubmit={submit} noValidate>
        <div><h1 className="h1">Choose your own password</h1><p className="sub">You signed in with the default password. Change it to continue.</p></div>
        {err.form && <div className="al bad" role="alert">{err.form}</div>}
        <input type="email" autoComplete="username" value={user.email} readOnly hidden />
        <Field label="Current password" error={err.current}>{box('current', 'current-password', true)}</Field>
        <Field label="New password" hint="At least 8 characters" error={err.next}>{box('next', 'new-password')}</Field>
        <Field label="Repeat new password" error={err.again}>{box('again', 'new-password')}</Field>
        <button className="btn a lg" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
        <button type="button" className="btn" onClick={() => logout().catch(error => setErr({ form: error.message }))}>Sign out</button>
      </form>
    </div>
  );
}
