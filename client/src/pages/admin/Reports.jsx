import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Icon from '../../components/Icon.jsx';
import { SkeletonTable } from '../../components/Loading.jsx';
import { Alert, Badge, Empty, PageHeader, Pager, fmtTime } from '../../components/ui.jsx';
import { downloadBlob } from '../../csv.js';

const REASONS = {
  face_mismatch: 'Face not recognised', liveness_failed: 'Liveness failed', outside_office: 'Outside office',
  gps_unavailable: 'No location', gps_inaccurate: 'Weak GPS', gps_stale: 'Old GPS', gps_invalid: 'Bad GPS',
  no_offices_assigned: 'No office assigned', already_in_today: 'Already clocked in today', already_out_today: 'Already clocked out today', not_in: 'Not clocked in', too_soon: 'Too soon',
};
import { localToday as today } from '../../dates.js';

export default function Reports() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ from: today(), to: today(), office: '', subsidiary: '', status: 'accepted' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, limit: 50 });
  const [loaded, setLoaded] = useState(false);
  const [offices, setOffices] = useState([]);
  const [subs, setSubs] = useState([]);
  const [error, setError] = useState('');
  const set = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  useEffect(() => {
    api.offices().then((d) => setOffices(d.items)).catch(() => {});
    if (user.role === 'super_admin') api.subsidiaries().then((d) => setSubs(d.items)).catch(() => {});
  }, [user.role]);

  const load = useCallback(() => {
    setError('');
    api.report({ ...filters, page }).then(setData).catch((e) => setError(e.message)).finally(() => setLoaded(true));
  }, [filters, page]);
  useEffect(() => { load(); }, [load]);

  async function exportCsv() {
    try { downloadBlob(await api.exportCsv(filters), `attendance_${filters.from || 'all'}_${filters.to || ''}.csv`); } catch (e) { setError(e.message); }
  }
  const officeOptions = filters.subsidiary ? offices.filter((o) => o.subsidiary === filters.subsidiary) : offices;

  return (
    <div>
      <PageHeader title="Attendance reports" subtitle="Filter by date, office and outcome, then export to CSV.">
        <button className="secondary" onClick={exportCsv}><Icon name="download" size={18} /> Export CSV</button>
      </PageHeader>
      <div className="card">
        <div className="filters">
          <label>From<input type="date" value={filters.from} onChange={(e) => set('from', e.target.value)} /></label>
          <label>To<input type="date" value={filters.to} onChange={(e) => set('to', e.target.value)} /></label>
          {user.role === 'super_admin' && (
            <label>Subsidiary<select value={filters.subsidiary} onChange={(e) => { set('subsidiary', e.target.value); set('office', ''); }}>
              <option value="">All subsidiaries</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          )}
          <label>Office<select value={filters.office} onChange={(e) => set('office', e.target.value)}>
            <option value="">All offices</option>{officeOptions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          <label>Show<select value={filters.status} onChange={(e) => set('status', e.target.value)}>
            <option value="accepted">Recorded</option><option value="rejected">Rejected</option></select></label>
        </div>
        <Alert>{error}</Alert>
        {!loaded ? <SkeletonTable /> : !data.items.length ? <Empty icon="chart" title="No records for these filters">Try a wider date range.</Empty> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>When</th><th>Employee</th><th>Subsidiary</th><th>Office</th><th>Type</th><th>{filters.status === 'rejected' ? 'Reason' : 'Verified by'}</th></tr></thead>
            <tbody>{data.items.map((a) => (
              <tr key={a.id}>
                <td data-label="When">{fmtTime(a.at)}</td>
                <td className="main" data-label="Employee"><b>{a.user?.name}</b><span className="sub">{a.user?.employeeId}</span></td>
                <td data-label="Subsidiary">{a.subsidiary?.name}</td>
                <td data-label="Office">{a.office?.name || '—'}</td>
                <td data-label="Type"><Badge kind={a.status === 'rejected' ? 'bad' : a.type}>{a.type === 'in' ? 'In' : 'Out'}</Badge></td>
                <td data-label={filters.status === 'rejected' ? 'Reason' : 'Verified by'}>{a.status === 'rejected' ? (REASONS[a.reason] || a.reason) : a.auto ? 'Auto clock-out' : a.method === 'network' ? 'Company network' : 'GPS'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <Pager page={page} total={data.total} limit={data.limit} onPage={setPage} />
      </div>
    </div>
  );
}
