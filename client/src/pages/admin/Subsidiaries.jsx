import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import Icon from '../../components/Icon.jsx';
import { SkeletonTable } from '../../components/Loading.jsx';
import { Alert, Badge, Empty, Field, Modal, PageHeader } from '../../components/ui.jsx';

export default function Subsidiaries() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '' });
  const load = useCallback(() => api.subsidiaries().then((d) => setItems(d.items)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function create(e) {
    e.preventDefault(); setError('');
    try { await api.createSubsidiary(form); setOpen(false); setForm({ name: '', code: '' }); load(); } catch (err) { setError(err.message); }
  }
  async function toggle(s) {
    try { await api.updateSubsidiary(s.id, { active: !s.active }); load(); } catch (err) { setError(err.message); }
  }

  return (
    <div>
      <PageHeader title="Subsidiaries" subtitle="The companies that make up the group.">
        <button onClick={() => setOpen(true)}><Icon name="plus" size={18} /> Add subsidiary</button>
      </PageHeader>
      <Alert>{error}</Alert>
      <div className="card">
        {!items && !error && <SkeletonTable rows={3} />}
        {items && !items.length && <Empty icon="layers" title="No subsidiaries yet">Add your first subsidiary to start setting up offices and employees.</Empty>}
        {!!items?.length && (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Name</th><th>Code</th><th>Status</th><th /></tr></thead>
            <tbody>{items.map((s) => (
              <tr key={s.id}>
                <td className="main" data-label="Name"><b>{s.name}</b></td>
                <td data-label="Code">{s.code}</td>
                <td data-label="Status"><Badge kind={s.active ? 'in' : 'bad'}>{s.active ? 'Active' : 'Inactive'}</Badge></td>
                <td className="actions"><div className="row"><button className="secondary sm" onClick={() => toggle(s)}>{s.active ? 'Deactivate' : 'Activate'}</button></div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {open && (
        <Modal title="Add subsidiary" onClose={() => setOpen(false)}>
          <form className="stack" onSubmit={create}>
            <Field label="Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Code" hint="A short unique code, for example ABC. It is used in CSV imports."><input required pattern="[A-Za-z0-9_-]+" minLength={2} maxLength={20} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
            <button style={{ width: '100%' }}>Create subsidiary</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
