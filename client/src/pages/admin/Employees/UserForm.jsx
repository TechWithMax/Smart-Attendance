import { useEffect, useMemo, useState } from 'react';
import { api } from '../../../api.js';
import Icon from '../../../components/Icon.jsx';
import { Alert, Field, Modal } from '../../../components/ui.jsx';

const empty = { employeeId: '', name: '', email: '', role: 'employee', subsidiary: '', offices: [], active: true, password: '' };

export default function UserForm({ initialData, user, onClose, onSaved }) {
  const editing = Boolean(initialData?.id);
  const [form, setForm] = useState({ ...empty, ...(initialData || {}) });
  const [subsidiaries, setSubsidiaries] = useState([]);
  const [offices, setOffices] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [credential, setCredential] = useState(null);
  const isSuper = user?.role === 'super_admin';

  useEffect(() => {
    let live = true;
    Promise.all([api.subsidiaries(), api.offices()]).then(([s, o]) => {
      if (!live) return;
      setSubsidiaries(s.items || []);
      setOffices(o.items || []);
      if (!editing && !isSuper && user?.subsidiary) setForm((f) => ({ ...f, subsidiary: user.subsidiary }));
    }).catch((e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [editing, isSuper, user?.subsidiary]);

  const availableOffices = useMemo(() => offices.filter((o) => o.subsidiary === form.subsidiary && o.active), [offices, form.subsidiary]);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggleOffice = (id) => setForm((f) => ({ ...f, offices: f.offices.includes(id) ? f.offices.filter((x) => x !== id) : [...f.offices, id] }));

  async function submit(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      if (editing) {
        const body = { employeeId: form.employeeId.trim(), name: form.name.trim(), email: form.email.trim(), offices: form.offices, active: Boolean(form.active) };
        const result = await api.updateUser(form.id, body);
        onSaved?.(result);
      } else {
        const body = { employeeId: form.employeeId.trim(), name: form.name.trim(), email: form.email.trim(), role: form.role, subsidiary: form.subsidiary, offices: form.offices };
        if (form.password.trim()) body.password = form.password;
        const result = await api.createUser(body);
        setCredential({ employeeId: result.user.employeeId, email: result.user.email, temporaryPassword: result.temporaryPassword });
        onSaved?.(result, { keepOpen: true });
      }
    } catch (e) {
      setError(e.details?.length ? e.details.map((x) => `${x.path?.join('.')}: ${x.message}`).join('; ') : e.message);
    } finally { setBusy(false); }
  }

  if (credential) return <Modal title="Employee created" onClose={onClose}><div className="stack"><Alert kind="warn">Save this temporary password now. It will not be shown again, and the employee must change it at first sign-in.</Alert><p><b>{credential.name || credential.employeeId}</b><br/><span className="muted">{credential.email}</span></p><div className="tmp">{credential.temporaryPassword}</div><button type="button" onClick={onClose}>Done</button></div></Modal>;

  return <Modal title={editing ? 'Edit employee' : 'Add employee'} onClose={onClose}>
    <form className="stack" onSubmit={submit}>
      <Alert>{error}</Alert>
      <div className="grid-2">
        <Field label="Employee ID"><input required maxLength={40} value={form.employeeId} onChange={(e) => set('employeeId', e.target.value)} disabled={editing} /></Field>
        <Field label="Full name"><input required maxLength={120} value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
      </div>
      <Field label="Email address"><input type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} /></Field>
      {!editing && <>
        <Field label="Subsidiary"><select required value={form.subsidiary} onChange={(e) => setForm((f) => ({ ...f, subsidiary: e.target.value, offices: [] }))} disabled={!isSuper && Boolean(user?.subsidiary)}><option value="">Select subsidiary</option>{subsidiaries.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        {isSuper && <Field label="Access role"><select value={form.role} onChange={(e) => set('role', e.target.value)}><option value="employee">Employee</option><option value="hr_admin">HR administrator</option></select></Field>}
        <Field label="Temporary password (optional)" hint="Leave blank to generate a secure temporary password automatically."><input type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} /></Field>
      </>}
      <Field label="Assigned offices" hint="Select the offices where this employee is allowed to clock in.">
        {!form.subsidiary ? <p className="muted small">Choose a subsidiary first.</p> : availableOffices.length ? <div className="office-checks">{availableOffices.map((o) => <label className="check" key={o.id}><input type="checkbox" checked={form.offices.includes(o.id)} onChange={() => toggleOffice(o.id)} />{o.name} <span className="muted small">({o.code})</span></label>)}</div> : <p className="muted small">No active offices found for this subsidiary. Create an office first.</p>}
      </Field>
      {editing && <label className="check"><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Account is active</label>}
      <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : <><Icon name="plus" size={17}/> Create employee</>}</button></div>
    </form>
  </Modal>;
}
