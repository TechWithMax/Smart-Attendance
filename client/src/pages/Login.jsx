import { useState } from 'react';
import { useAuth } from '../auth.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { Alert } from '../components/ui.jsx';

export default function Login() {
  const { login, notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); clearNotice();
    try { await login(email.trim(), password); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth">
      <div className="auth-hero">
        <img src="/brand/logo-white.png" alt="Enterprise Group — Your Advantage" />
        <p>Attendance for Enterprise Group and its subsidiaries</p>
      </div>
      <form className="auth-card stack" onSubmit={submit}>
        <div><h1>Sign in</h1><p className="muted small" style={{ marginTop: 4 }}>Use the work email and password given to you by HR.</p></div>
        <Alert kind="info">{notice}</Alert>
        <Alert>{error}</Alert>
        <div className="field"><label htmlFor="e">Work email</label><input id="e" type="email" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label htmlFor="p">Password</label><PasswordInput id="p" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <button disabled={busy} style={{ width: '100%' }}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="auth-pad" />
      <div className="auth-foot">© {new Date().getFullYear()} Enterprise Group</div>
    </div>
  );
}
