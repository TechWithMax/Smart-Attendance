import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Icon from '../../components/Icon.jsx';
import { SkeletonTable } from '../../components/Loading.jsx';
import { Alert, Badge, Empty, Field, Modal, PageHeader } from '../../components/ui.jsx';
import { OFFICE_TEMPLATE, downloadBlob } from '../../csv.js';

const blank = (subsidiary) => ({ subsidiary, name: '', code: '', address: '', lat: '', lng: '', radiusMeters: 150, cidrs: '', allowGps: true, allowNetwork: false, active: true });

function OfficeForm({ initial, subsidiaries, isSuper, onSaved, onClose }) {
  const [f, setF] = useState(initial);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const editing = !!f.id;
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));

  function useMyLocation() {
    setNote('Getting location… stand at the office entrance.');
    navigator.geolocation?.getCurrentPosition(
      (p) => { set('lat', p.coords.latitude.toFixed(6)); set('lng', p.coords.longitude.toFixed(6)); setNote(`Location set (accuracy ±${Math.round(p.coords.accuracy)} m).`); },
      () => setNote('Could not read your location. Enter the coordinates manually.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  async function addMyIp() {
    try {
      const { ip } = await api.myIp();
      set('cidrs', (f.cidrs ? f.cidrs.trim() + '\n' : '') + ip);
      set('allowNetwork', true);
      setNote(`Added ${ip}. Do this while connected to the office network, and check it is the office's fixed public IP.`);
    } catch (e) { setNote(e.message); }
  }

  async function submit(e) {
    e.preventDefault(); setError('');
    const hasCoords = f.lat !== '' && f.lng !== '';
    const body = {
      name: f.name.trim(), code: f.code.trim(), address: f.address.trim(),
      location: hasCoords ? { lat: Number(f.lat), lng: Number(f.lng) } : null,
      radiusMeters: Number(f.radiusMeters),
      allowedCidrs: f.cidrs.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean),
      allowGps: f.allowGps, allowNetwork: f.allowNetwork, active: f.active,
    };
    try {
      if (editing) await api.updateOffice(f.id, body);
      else await api.createOffice({ ...body, allowGps: true, allowNetwork: false, allowedCidrs: [], subsidiary: f.subsidiary });
      onSaved();
    } catch (err) {
      setError(err.details?.length ? err.details.map((d) => `${d.path}: ${d.message}`).join('; ') : err.message);
    }
  }

  return (
    <Modal title={editing ? 'Edit office' : 'Add office'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Alert>{error}</Alert>
        {!editing && isSuper && (
          <Field label="Subsidiary"><select required value={f.subsidiary} onChange={(e) => set('subsidiary', e.target.value)}>
            <option value="">Select…</option>{subsidiaries.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        )}
        <div className="row">
          <div className="grow"><Field label="Name"><input required value={f.name} onChange={(e) => set('name', e.target.value)} /></Field></div>
          <div className="grow"><Field label="Code" hint="Unique, e.g. ABC-HQ"><input required pattern="[A-Za-z0-9_-]+" value={f.code} disabled={editing} onChange={(e) => set('code', e.target.value)} /></Field></div>
        </div>
        <Field label="Address"><input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <hr className="divider" /><h3>Location (GPS)</h3>
        {editing && <label className="check"><input type="checkbox" checked={f.allowGps} onChange={(e) => set('allowGps', e.target.checked)} /> Allow clock-in by GPS</label>}
        {!editing && <p className="muted small">Employees clock in when they are inside this area. Stand at the office and tap “Use my current location”, or enter the coordinates.</p>}
        <div className="row">
          <div className="grow"><Field label="Latitude"><input inputMode="decimal" required={!editing} value={f.lat} onChange={(e) => set('lat', e.target.value)} /></Field></div>
          <div className="grow"><Field label="Longitude"><input inputMode="decimal" required={!editing} value={f.lng} onChange={(e) => set('lng', e.target.value)} /></Field></div>
          <div className="grow"><Field label="Radius (m)"><input type="number" min={10} max={5000} value={f.radiusMeters} onChange={(e) => set('radiusMeters', e.target.value)} /></Field></div>
        </div>
        <button type="button" className="secondary" onClick={useMyLocation}><Icon name="pin" size={18} /> Use my current location</button>
        {editing && (<>
        <hr className="divider" /><h3>Company network <span className="muted small" style={{ fontWeight: 400 }}>(optional)</span></h3>
        <label className="check"><input type="checkbox" checked={f.allowNetwork} onChange={(e) => set('allowNetwork', e.target.checked)} /> Allow clock-in from the company network</label>
        <Field label="Allowed IPs / ranges" hint="One per line, e.g. 203.0.113.0/24 or 198.51.100.7. Use the office's fixed public IP or VPN range.">
          <textarea value={f.cidrs} onChange={(e) => set('cidrs', e.target.value)} />
        </Field>
        {!f.allowNetwork && f.cidrs.trim() && <Alert kind="warn">The company-network check is off, so these ranges are not used. Tick the box above to turn it on.</Alert>}
        <button type="button" className="secondary" onClick={addMyIp}><Icon name="wifi" size={18} /> Add my current network IP</button>
        <Alert kind="info">{note}</Alert>
        </>)}
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} /> Office is active</label>
        <button style={{ width: '100%' }}>{editing ? 'Save changes' : 'Create office'}</button>
      </form>
    </Modal>
  );
}

function ImportModal({ onClose, onDone }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function pick(e) { const file = e.target.files?.[0]; if (file) setText(await file.text()); }
  async function run() {
    setBusy(true); setError(''); setResult(null);
    try { setResult(await api.importOffices(text)); onDone(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Import offices from CSV" onClose={onClose}>
      <div className="stack">
        <p className="muted small">Existing offices (matched by code) are updated, and blank cells keep what is already saved. Network columns (<code>cidrs</code>, <code>allow_network</code>) are optional: the company-network check stays <b>off</b> unless <code>allow_network</code> is <code>true</code>. Every office needs GPS coordinates or a network range. Use <code>;</code> between several ranges.</p>
        <button className="secondary" onClick={() => downloadBlob(new Blob([OFFICE_TEMPLATE], { type: 'text/csv' }), 'offices-template.csv')}>Download template</button>
        <input type="file" accept=".csv,text/csv" onChange={pick} />
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="…or paste CSV here" />
        <Alert>{error}</Alert>
        {result && (
          <Alert kind={result.errors.length ? 'warn' : 'ok'}>
            Created {result.created}, updated {result.updated}, {result.errors.length} error(s).
            {result.errors.map((x) => <div key={x.line}>Line {x.line}{x.code ? ` (${x.code})` : ''}: {x.message}</div>)}
          </Alert>
        )}
        {result?.warnings?.length > 0 && (
          <Alert kind="warn">{result.warnings.map((x) => <div key={`w${x.line}`}>Line {x.line} ({x.code}): {x.message}</div>)}</Alert>
        )}
        <button disabled={!text.trim() || busy} onClick={run}>{busy ? 'Importing…' : 'Import'}</button>
      </div>
    </Modal>
  );
}

export default function Offices() {
  const { user } = useAuth();
  const isSuper = user.role === 'super_admin';
  const [offices, setOffices] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [subs, setSubs] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [importing, setImporting] = useState(false);

  const load = useCallback(() => {
    api.offices().then((d) => setOffices(d.items)).catch((e) => setError(e.message)).finally(() => setLoaded(true));
    api.subsidiaries().then((d) => setSubs(d.items)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  const subName = (id) => subs.find((s) => s.id === id)?.name ?? '';
  const edit = (o) => setEditing({ id: o.id, subsidiary: o.subsidiary, name: o.name, code: o.code, address: o.address || '',
    lat: o.location?.lat ?? '', lng: o.location?.lng ?? '', radiusMeters: o.radiusMeters, cidrs: o.allowedCidrs.join('\n'),
    allowGps: o.allowGps, allowNetwork: o.allowNetwork, active: o.active });

  return (
    <div>
      <PageHeader title="Offices" subtitle="Where employees may clock in: a GPS area, the company network, or both.">
        <button className="secondary" onClick={() => setImporting(true)}><Icon name="upload" size={18} /> Import CSV</button>
        <button onClick={() => setEditing(blank(isSuper ? '' : user.subsidiary))}><Icon name="plus" size={18} /> Add office</button>
      </PageHeader>
      <Alert>{error}</Alert>
      <div className="card">
        {!loaded ? <SkeletonTable rows={4} /> : !offices.length ? <Empty icon="building" title="No offices yet">Add an office, or import many at once from a CSV file.</Empty> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Office</th><th>Subsidiary</th><th>GPS area</th><th>Network ranges</th><th>Status</th><th /></tr></thead>
            <tbody>{offices.map((o) => (
              <tr key={o.id}>
                <td className="main" data-label="Office"><b>{o.name}</b><span className="sub">{o.code}</span></td>
                <td data-label="Subsidiary">{subName(o.subsidiary)}</td>
                <td data-label="GPS area">{o.allowGps && o.location ? `${o.radiusMeters} m radius` : '—'}</td>
                <td data-label="Network ranges">{o.allowNetwork && o.allowedCidrs.length ? o.allowedCidrs.length : '—'}</td>
                <td data-label="Status"><Badge kind={o.active ? 'in' : 'bad'}>{o.active ? 'Active' : 'Inactive'}</Badge></td>
                <td className="actions"><div className="row"><button className="secondary sm" onClick={() => edit(o)}><Icon name="edit" size={16} /> Edit</button></div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {editing && <OfficeForm initial={editing} subsidiaries={subs} isSuper={isSuper} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {importing && <ImportModal onClose={() => setImporting(false)} onDone={load} />}
    </div>
  );
}
