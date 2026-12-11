import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Icon from '../../components/Icon.jsx';
import { SkeletonTable } from '../../components/Loading.jsx';
import { Alert, Badge, Empty, Field, Modal, PageHeader } from '../../components/ui.jsx';
import { OFFICE_TEMPLATE, downloadBlob } from '../../csv.js';

/* ---------- Form <-> API mapping ---------- */

const blankForm = (subsidiary = '') => ({
  subsidiary, name: '', code: '', address: '', lat: '', lng: '',
  radiusMeters: 150, cidrs: '', allowGps: true, allowNetwork: false, active: true,
});

const toForm = (office) => ({
  id: office.id,
  subsidiary: office.subsidiary,
  name: office.name,
  code: office.code,
  address: office.address ?? '',
  lat: office.location?.lat ?? '',
  lng: office.location?.lng ?? '',
  radiusMeters: office.radiusMeters,
  cidrs: office.allowedCidrs.join('\n'),
  allowGps: office.allowGps,
  allowNetwork: office.allowNetwork,
  active: office.active,
});

const parseCidrs = (text) => text.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);

const toBody = (form) => ({
  name: form.name.trim(),
  code: form.code.trim(),
  address: form.address.trim(),
  location: form.lat === '' ? null : { lat: Number(form.lat), lng: Number(form.lng) },
  radiusMeters: Number(form.radiusMeters),
  allowedCidrs: parseCidrs(form.cidrs),
  allowGps: form.allowGps,
  allowNetwork: form.allowNetwork,
  active: form.active,
});

const coordinateError = ({ lat, lng }) => {
  const values = [lat, lng].map((v) => String(v).trim());
  if (values.every((v) => v === '')) return '';
  if (values.some((v) => v === '' || !Number.isFinite(Number(v)))) {
    return 'Enter both latitude and longitude as numbers, or leave both blank.';
  }
  return '';
};

const errorMessage = (err) =>
  err.details?.length ? err.details.map((d) => `${d.path}: ${d.message}`).join('; ') : err.message;

const getPosition = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000 });
  });

/* ---------- Data ---------- */

function useOffices() {
  const [offices, setOffices] = useState([]);
  const [subsidiaries, setSubsidiaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setError('');
    // Subsidiary names are optional extras, so their failure is ignored.
    api.subsidiaries().then(({ items }) => setSubsidiaries(items)).catch(() => {});
    try {
      const { items } = await api.offices();
      setOffices(items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  return { offices, subsidiaries, loading, error, reload };
}

/* ---------- Office form ---------- */

function OfficeForm({ initial, subsidiaries, isSuper, onSaved, onClose }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const editing = Boolean(form.id);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const bind = (key) => ({ value: form[key], onChange: (e) => update({ [key]: e.target.value }) });
  const bindCheck = (key) => ({ checked: form[key], onChange: (e) => update({ [key]: e.target.checked }) });

  async function fillLocation() {
    setNote('Getting location… stand at the office entrance.');
    try {
      const { coords } = await getPosition();
      update({ lat: coords.latitude.toFixed(6), lng: coords.longitude.toFixed(6) });
      setNote(`Location set (accuracy ±${Math.round(coords.accuracy)} m).`);
    } catch {
      setNote('Could not read your location. Enter the coordinates manually.');
    }
  }

  async function addMyIp() {
    try {
      const { ip } = await api.myIp();
      setForm((current) => ({
        ...current,
        cidrs: [...new Set([...parseCidrs(current.cidrs), ip])].join('\n'),
        allowNetwork: true,
      }));
      setNote(`Added ${ip}. Do this while connected to the office network, and check it is the office's fixed public IP.`);
    } catch (err) {
      setNote(err.message);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const invalid = coordinateError(form);
    setError(invalid);
    if (invalid) return;

    setSaving(true);
    try {
      const body = toBody(form);
      if (editing) {
        await api.updateOffice(form.id, body);
      } else {
        await api.createOffice({
          ...body, subsidiary: form.subsidiary, allowGps: true, allowNetwork: false, allowedCidrs: [],
        });
      }
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={editing ? 'Edit office' : 'Add office'} onClose={onClose}>
      <form className="stack" onSubmit={handleSubmit}>
        <Alert>{error}</Alert>

        {!editing && isSuper && (
          <Field label="Subsidiary">
            <select required {...bind('subsidiary')}>
              <option value="">Select…</option>
              {subsidiaries.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </Field>
        )}

        <div className="row">
          <div className="grow"><Field label="Name"><input required {...bind('name')} /></Field></div>
          <div className="grow">
            <Field label="Code" hint="Unique, e.g. ABC-HQ">
              <input required pattern="[A-Za-z0-9_\-]+" disabled={editing} {...bind('code')} />
            </Field>
          </div>
        </div>
        <Field label="Address"><input {...bind('address')} /></Field>

        <hr className="divider" />
        <h3>Location (GPS)</h3>
        {editing ? (
          <label className="check"><input type="checkbox" {...bindCheck('allowGps')} /> Allow clock-in by GPS</label>
        ) : (
          <p className="muted small">Employees clock in when they are inside this area. Stand at the office and tap “Use my current location”, or enter the coordinates.</p>
        )}
        <div className="row">
          <div className="grow"><Field label="Latitude"><input inputMode="decimal" required={!editing} {...bind('lat')} /></Field></div>
          <div className="grow"><Field label="Longitude"><input inputMode="decimal" required={!editing} {...bind('lng')} /></Field></div>
          <div className="grow"><Field label="Radius (m)"><input type="number" min={10} max={5000} {...bind('radiusMeters')} /></Field></div>
        </div>
        <button type="button" className="secondary" onClick={fillLocation}>
          <Icon name="pin" size={18} /> Use my current location
        </button>

        {editing && (
          <>
            <hr className="divider" />
            <h3>Company network <span className="muted small" style={{ fontWeight: 400 }}>(optional)</span></h3>
            <label className="check"><input type="checkbox" {...bindCheck('allowNetwork')} /> Allow clock-in from the company network</label>
            <Field label="Allowed IPs / ranges" hint="One per line, e.g. 203.0.113.0/24 or 198.51.100.7. Use the office's fixed public IP or VPN range.">
              <textarea {...bind('cidrs')} />
            </Field>
            {!form.allowNetwork && form.cidrs.trim() && (
              <Alert kind="warn">The company-network check is off, so these ranges are not used. Tick the box above to turn it on.</Alert>
            )}
            <button type="button" className="secondary" onClick={addMyIp}>
              <Icon name="wifi" size={18} /> Add my current network IP
            </button>
          </>
        )}

        <Alert kind="info">{note}</Alert>
        <label className="check"><input type="checkbox" {...bindCheck('active')} /> Office is active</label>
        <button disabled={saving} style={{ width: '100%' }}>
          {saving ? 'Saving…' : editing ? 'Save changes' : 'Create office'}
        </button>
      </form>
    </Modal>
  );
}

/* ---------- CSV import ---------- */

function ImportResult({ result }) {
  const { created, updated, errors, warnings = [] } = result;
  return (
    <>
      <Alert kind={errors.length ? 'warn' : 'ok'}>
        Created {created}, updated {updated}, {errors.length} error(s).
        {errors.map(({ line, code, message }, i) => (
          <div key={`${line}-${i}`}>Line {line}{code ? ` (${code})` : ''}: {message}</div>
        ))}
      </Alert>
      {warnings.length > 0 && (
        <Alert kind="warn">
          {warnings.map(({ line, code, message }, i) => (
            <div key={`${line}-${i}`}>Line {line} ({code}): {message}</div>
          ))}
        </Alert>
      )}
    </>
  );
}

function ImportModal({ onClose, onDone }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function pickFile(event) {
    const file = event.target.files?.[0];
    if (file) setText(await file.text());
  }

  async function runImport() {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      setResult(await api.importOffices(text));
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const downloadTemplate = () =>
    downloadBlob(new Blob([OFFICE_TEMPLATE], { type: 'text/csv' }), 'offices-template.csv');

  return (
    <Modal title="Import offices from CSV" onClose={onClose}>
      <div className="stack">
        <p className="muted small">
          Existing offices (matched by code) are updated, and blank cells keep what is already saved. Network columns
          (<code>cidrs</code>, <code>allow_network</code>) are optional: the company-network check stays <b>off</b> unless{' '}
          <code>allow_network</code> is <code>true</code>. Every office needs GPS coordinates or a network range. Use{' '}
          <code>;</code> between several ranges.
        </p>
        <button type="button" className="secondary" onClick={downloadTemplate}>Download template</button>
        <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={pickFile} />
        <textarea value={text} aria-label="CSV text" onChange={(e) => setText(e.target.value)} placeholder="…or paste CSV here" />
        <Alert>{error}</Alert>
        {result && <ImportResult result={result} />}
        <button type="button" disabled={!text.trim() || busy} onClick={runImport}>
          {busy ? 'Importing…' : 'Import'}
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Table ---------- */

function OfficeRow({ office, subsidiaryName, onEdit }) {
  const { name, code, allowGps, location, radiusMeters, allowNetwork, allowedCidrs, active } = office;
  return (
    <tr>
      <td className="main" data-label="Office"><b>{name}</b><span className="sub">{code}</span></td>
      <td data-label="Subsidiary">{subsidiaryName}</td>
      <td data-label="GPS area">{allowGps && location ? `${radiusMeters} m radius` : '—'}</td>
      <td data-label="Network ranges">{(allowNetwork && allowedCidrs.length) || '—'}</td>
      <td data-label="Status"><Badge kind={active ? 'in' : 'bad'}>{active ? 'Active' : 'Inactive'}</Badge></td>
      <td className="actions">
        <div className="row">
          <button type="button" className="secondary sm" onClick={() => onEdit(office)}>
            <Icon name="edit" size={16} /> Edit
          </button>
        </div>
      </td>
    </tr>
  );
}

function OfficeTable({ offices, subsidiaries, onEdit }) {
  const names = useMemo(() => new Map(subsidiaries.map((s) => [s.id, s.name])), [subsidiaries]);
  return (
    <div className="table-wrap">
      <table className="rtable">
        <thead>
          <tr><th>Office</th><th>Subsidiary</th><th>GPS area</th><th>Network ranges</th><th>Status</th><th /></tr>
        </thead>
        <tbody>
          {offices.map((office) => (
            <OfficeRow key={office.id} office={office} subsidiaryName={names.get(office.subsidiary)} onEdit={onEdit} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Page ---------- */

export default function Offices() {
  const { user } = useAuth();
  const isSuper = user.role === 'super_admin';
  const { offices, subsidiaries, loading, error, reload } = useOffices();
  const [formValues, setFormValues] = useState(null);
  const [importing, setImporting] = useState(false);

  const renderContent = () => {
    if (loading) return <SkeletonTable rows={4} />;
    if (!offices.length) {
      return <Empty icon="building" title="No offices yet">Add an office, or import many at once from a CSV file.</Empty>;
    }
    return <OfficeTable offices={offices} subsidiaries={subsidiaries} onEdit={(o) => setFormValues(toForm(o))} />;
  };

  const handleSaved = () => {
    setFormValues(null);
    reload();
  };

  return (
    <div>
      <PageHeader title="Offices" subtitle="Where employees may clock in: a GPS area, the company network, or both.">
        <button type="button" className="secondary" onClick={() => setImporting(true)}>
          <Icon name="upload" size={18} /> Import CSV
        </button>
        <button type="button" onClick={() => setFormValues(blankForm(isSuper ? '' : user.subsidiary))}>
          <Icon name="plus" size={18} /> Add office
        </button>
      </PageHeader>
      <Alert>{error}</Alert>
      <div className="card">{renderContent()}</div>

      {formValues && (
        <OfficeForm
          initial={formValues}
          subsidiaries={subsidiaries}
          isSuper={isSuper}
          onClose={() => setFormValues(null)}
          onSaved={handleSaved}
        />
      )}
      {importing && <ImportModal onClose={() => setImporting(false)} onDone={reload} />}
    </div>
  );
}