import { useState } from 'react';
import { api } from '../../../api.js';
import { EMPLOYEE_TEMPLATE, downloadBlob } from '../../../csv.js';
import Icon from '../../../components/Icon.jsx';
import { Alert, Modal } from '../../../components/ui.jsx';
import { downloadCredentials } from './employee.utils.js';

export default function ImportEmployeesModal({ onClose, onDone }) {
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function chooseFile(e) { const file = e.target.files?.[0]; if (file) setCsv(await file.text()); }
  async function importRows() {
    setBusy(true); setError(''); setResult(null);
    try { const data = await api.importUsers(csv); setResult(data); onDone?.(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  const created = result?.created || [];
  return <Modal title="Import employees from CSV" onClose={onClose}>
    <div className="stack">
      <p className="muted small">Required columns: <code>employee_id,name,email,subsidiary_code,office_codes,role</code>. Use subsidiary and office codes exactly as configured. Separate multiple office codes with semicolons. Existing employee IDs or emails are skipped.</p>
      <button type="button" className="secondary" onClick={() => downloadBlob(new Blob([EMPLOYEE_TEMPLATE], { type: 'text/csv;charset=utf-8' }), 'employees-template.csv')}><Icon name="download" size={17}/> Download CSV template</button>
      <input type="file" accept=".csv,text/csv" onChange={chooseFile}/>
      <textarea rows={7} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="Or paste CSV content here…" />
      <Alert>{error}</Alert>
      {result && <Alert kind={result.errors?.length ? 'warn' : 'ok'}>Created {created.length}, skipped {result.skipped?.length || 0}, errors {result.errors?.length || 0}.</Alert>}
      {result?.errors?.length > 0 && <div className="import-results"><b>Rows with errors</b>{result.errors.map((x) => <p key={`${x.line}-${x.employeeId}`}>Line {x.line}: {x.message}</p>)}</div>}
      {result?.skipped?.length > 0 && <div className="import-results"><b>Skipped rows</b>{result.skipped.map((x) => <p key={`${x.line}-${x.employeeId}`}>Line {x.line} ({x.employeeId}): {x.reason}</p>)}</div>}
      {created.length > 0 && <><Alert kind="warn">Temporary passwords are only available now. Download or save them securely before closing this window.</Alert><button type="button" className="secondary" onClick={() => downloadCredentials(created)}><Icon name="download" size={17}/> Download credentials CSV</button></>}
      <div className="row" style={{ justifyContent: 'flex-end' }}>{result ? <button type="button" onClick={onClose}>Done</button> : <><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="button" disabled={!csv.trim() || busy} onClick={importRows}>{busy ? 'Importing…' : 'Import employees'}</button></>}</div>
    </div>
  </Modal>;
}
