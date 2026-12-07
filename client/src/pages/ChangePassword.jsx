import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { Alert, PageHeader } from '../components/ui.jsx';

export default function ChangePassword({ forced = false }) {
  const { refresh, logout } = useAuth();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setDone(false);
    if (next.length < 8) return setError('Use at least 8 characters.');
    if (next !== again) return setError('The new passwords do not match.');
    setBusy(true);
    try {
      await api.changePassword(cur, next);
      setCur(''); setNext(''); setAgain(''); setDone(true);
      await refresh();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  const fields = (
    <>
      {forced && <Alert kind="warn">You are using a temporary password. Choose your own password to continue.</Alert>}
      <Alert>{error}</Alert>
      <Alert kind="ok">{done ? 'Your password has been changed.' : ''}</Alert>
      <div className="field"><label htmlFor="c">{forced ? 'Temporary password' : 'Current password'}</label><PasswordInput id="c" autoComplete="current-password" required value={cur} onChange={(e) => setCur(e.target.value)} /></div>
      <div className="field"><label htmlFor="n">New password</label><PasswordInput id="n" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} /><div className="hint-text">At least 8 characters.</div></div>
      <div className="field"><label htmlFor="a">Repeat new password</label><PasswordInput id="a" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} /></div>
      <button disabled={busy} style={{ width: '100%' }}>{busy ? 'Saving…' : 'Change password'}</button>
    </>
  );

  if (!forced) {
    return (
      <div style={{ maxWidth: 480 }}>
        <PageHeader title="Change password" subtitle="Keep your account secure." />
        <form className="card stack" onSubmit={submit}>{fields}</form>
      </div>
    );
  }
  return (
    <div className="auth">
      <div className="auth-hero">
        <img src="/brand/logo-white.png" alt="Enterprise Group — Your Advantage" />
      </div>
      <form className="auth-card stack" onSubmit={submit}>
        <div><h1>Set a new password</h1></div>
        {fields}
        <button type="button" className="secondary" style={{ width: '100%' }} onClick={logout}>Sign out</button>
      </form>
      <div className="auth-pad" />
      <div className="auth-foot">© {new Date().getFullYear()} Enterprise Group</div>
    </div>
  );
}
