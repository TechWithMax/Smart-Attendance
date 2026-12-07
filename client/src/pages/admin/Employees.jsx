import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Icon from '../../components/Icon.jsx';
import { SkeletonTable } from '../../components/Loading.jsx';
import { Alert, Badge, Empty, Field, Modal, PageHeader, Pager } from '../../components/ui.jsx';
import { EMPLOYEE_TEMPLATE, downloadBlob } from '../../csv.js';

function Credentials({ rows, onClose }) {
  const save = () => downloadBlob(new Blob(['employee_id,email,temporary_password\n' + rows.map((r) => `${r.employeeId},${r.email},${r.temporaryPassword}`).join('\n')], { type: 'text/csv' }), 'temporary-passwords.csv');
  return (
    <Modal title="Temporary passwords" onClose={onClose}>
      <div className="stack">
        <Alert kind="warn">These are shown only once. Share each privately; people must change theirs on first sign-in.</Alert>
        {rows.length > 1 && <button className="secondary" onClick={save}><Icon name="download" size={18} /> Download as CSV</button>}
        {rows.map((r) => <div key={r.email}><div className="small muted">{r.email}</div><div className="tmp">{r.temporaryPassword}</div></div>)}
        <button style={{ width: '100%' }} onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}

function UserForm({ initial, subsidiaries, offices, isSuper, onSaved, onClose, onCreds }) {
  const [f, setF] = useState(initial);
  const [error, setError] = useState('');
  const editing = !!f.id;
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const subOffices = offices.filter((o) => o.subsidiary === f.subsidiary);
  const toggleOffice = (id) => set('offices', f.offices.includes(id) ? f.offices.filter((x) => x !== id) : [...f.offices, id]);

  async function submit(e) {
    e.preventDefault(); setError('');
    try {
      if (editing) {
        await api.updateUser(f.id, { name: f.name.trim(), email: f.email.trim(), employeeId: f.employeeId.trim(), offices: f.offices, active: f.active });
      } else {
        const r = await api.createUser({ name: f.name.trim(), email: f.email.trim(), employeeId: f.employeeId.trim(), role: f.role, subsidiary: f.subsidiary, offices: f.offices });
        onCreds([{ email: r.user.email, employeeId: r.user.employeeId, temporaryPassword: r.temporaryPassword }]);
      }
      onSaved();
    } catch (err) { setError(err.details?.length ? err.details.map((d) => `${d.path}: ${d.message}`).join('; ') : err.message); }
  }

  return (
    <Modal title={editing ? 'Edit employee' : 'Add employee'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Alert>{error}</Alert>
        {!editing && isSuper && (
          <Field label="Subsidiary"><select required value={f.subsidiary} onChange={(e) => setF({ ...f, subsidiary: e.target.value, offices: [] })}>
            <option value="">Select…</option>{subsidiaries.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        )}
        <div className="row">
          <div className="grow"><Field label="Full name"><input required value={f.name} onChange={(e) => set('name', e.target.value)} /></Field></div>
          <div className="grow"><Field label="Employee ID"><input required value={f.employeeId} onChange={(e) => set('employeeId', e.target.value)} /></Field></div>
        </div>
        <Field label="Email"><input type="email" required value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        {!editing && isSuper && (
          <Field label="Role"><select value={f.role} onChange={(e) => set('role', e.target.value)}><option value="employee">Employee</option><option value="hr_admin">HR admin</option></select></Field>
        )}
        <div>
          <label>Offices they may clock in at</label>
          {!subOffices.length && <p className="muted small">{f.subsidiary ? 'This subsidiary has no offices yet.' : 'Choose a subsidiary first.'}</p>}
          {subOffices.map((o) => (
            <label key={o.id} className="check"><input type="checkbox" checked={f.offices.includes(o.id)} onChange={() => toggleOffice(o.id)} /> {o.name} <span className="muted small">({o.code})</span></label>
          ))}
        </div>
        {editing && <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} /> Account is active</label>}
        <button style={{ width: '100%' }}>{editing ? 'Save changes' : 'Create employee'}</button>
      </form>
    </Modal>
  );
}

function ImportModal({ onClose, onDone, onCreds }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function pick(e) { const file = e.target.files?.[0]; if (file) setText(await file.text()); }
  async function run() {
    setBusy(true); setError(''); setResult(null);
    try { const r = await api.importUsers(text); setResult(r); onDone(); if (r.created.length) onCreds(r.created); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Import employees from CSV" onClose={onClose}>
      <div className="stack">
        <p className="muted small">Existing employee IDs/emails are skipped. Use <code>;</code> between several office codes.</p>
        <button className="secondary" onClick={() => downloadBlob(new Blob([EMPLOYEE_TEMPLATE], { type: 'text/csv' }), 'employees-template.csv')}>Download template</button>
        <input type="file" accept=".csv,text/csv" onChange={pick} />
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="…or paste CSV here" />
        <Alert>{error}</Alert>
        {result && (
          <Alert kind={result.errors.length ? 'warn' : 'ok'}>
            Created {result.created.length}, skipped {result.skipped.length}, {result.errors.length} error(s).
            {result.errors.map((x) => <div key={x.line}>Line {x.line}{x.employeeId ? ` (${x.employeeId})` : ''}: {x.message}</div>)}
          </Alert>
        )}
        <button disabled={!text.trim() || busy} onClick={run}>{busy ? 'Importing…' : 'Import'}</button>
      </div>
    </Modal>
  );
}

export default function Employees() {
  const { user } = useAuth();
  const isSuper = user.role === 'super_admin';
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, limit: 50 });
  const [loaded, setLoaded] = useState(false);
  const [subs, setSubs] = useState([]);
  const [offices, setOffices] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [importing, setImporting] = useState(false);
  const [creds, setCreds] = useState(null);

  const load = useCallback(() => api.users({ q, page }).then(setData).catch((e) => setError(e.message)).finally(() => setLoaded(true)), [q, page]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => {
    api.subsidiaries().then((d) => setSubs(d.items)).catch(() => {});
    api.offices().then((d) => setOffices(d.items)).catch(() => {});
  }, []);

  const subName = (id) => subs.find((s) => s.id === id)?.name ?? '';
  const edit = (u) => setEditing({ id: u.id, name: u.name, email: u.email, employeeId: u.employeeId, subsidiary: u.subsidiary, offices: u.offices, active: u.active, role: u.role });
  const run = (fn) => async () => { setError(''); try { await fn(); } catch (e) { setError(e.message); } };

  return (
    <div>
      <PageHeader title="Employees" subtitle="Add people, assign their offices and manage face registration.">
        <button className="secondary" onClick={() => setImporting(true)}><Icon name="upload" size={18} /> Import CSV</button>
        <button onClick={() => setEditing({ name: '', email: '', employeeId: '', subsidiary: isSuper ? '' : user.subsidiary, offices: [], active: true, role: 'employee' })}><Icon name="plus" size={18} /> Add employee</button>
      </PageHeader>
      <Alert>{error}</Alert>
      <div className="card">
        <div className="search" style={{ marginBottom: 14 }}><Icon name="search" size={18} /><input type="search" aria-label="Search employees" placeholder="Search employees" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        {!loaded ? <SkeletonTable /> : !data.items.length ? <Empty icon="users" title="No employees found">Try a different search, or add an employee.</Empty> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Employee</th><th>Subsidiary</th><th>Offices</th><th>Face</th><th>Status</th><th /></tr></thead>
            <tbody>{data.items.map((u) => (
              <tr key={u.id}>
                <td className="main" data-label="Employee"><b>{u.name}</b>{u.role !== 'employee' && <> <Badge kind="brand">{u.role === 'super_admin' ? 'Group admin' : 'HR'}</Badge></>}<span className="sub">{u.employeeId} · {u.email}</span></td>
                <td data-label="Subsidiary">{subName(u.subsidiary) || '—'}</td>
                <td data-label="Offices">{u.offices.length}</td>
                <td data-label="Face"><Badge kind={u.faceEnrolled ? 'in' : ''}>{u.faceEnrolled ? 'Registered' : 'Not yet'}</Badge></td>
                <td data-label="Status"><Badge kind={u.active ? 'in' : 'bad'}>{u.active ? 'Active' : 'Disabled'}</Badge></td>
                <td className="actions"><div className="row">
                  <button className="secondary sm" onClick={() => edit(u)}><Icon name="edit" size={16} /> Edit</button>
                  <button className="secondary sm" onClick={run(async () => { if (confirm(`Reset the password for ${u.name}?`)) { const r = await api.resetPassword(u.id); setCreds([{ email: u.email, employeeId: u.employeeId, temporaryPassword: r.temporaryPassword }]); } })}><Icon name="key" size={16} /> Reset password</button>
                  {u.faceEnrolled && <button className="secondary sm" onClick={run(async () => { if (confirm(`Erase ${u.name}'s registered face? They will need to register again.`)) { await api.eraseFace(u.id); load(); } })}>Erase face</button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <Pager page={page} total={data.total} limit={data.limit} onPage={setPage} />
      </div>
      {editing && <UserForm initial={editing} subsidiaries={subs} offices={offices} isSuper={isSuper} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} onCreds={setCreds} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onDone={load} onCreds={setCreds} />}
      {creds && <Credentials rows={creds} onClose={() => setCreds(null)} />}
    </div>
  );
}
