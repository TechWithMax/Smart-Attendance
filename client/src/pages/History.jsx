import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { SkeletonTable } from '../components/Loading.jsx';
import { Alert, Badge, Empty, PageHeader, fmtTime } from '../components/ui.jsx';

export default function History() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.myAttendance().then((d) => setItems(d.items)).catch((e) => setError(e.message)); }, []);
  return (
    <div>
      <PageHeader title="My history" subtitle="Your most recent clock-ins and clock-outs." />
      <Alert>{error}</Alert>
      <div className="card">
        {!items && !error && <SkeletonTable rows={4} />}
        {items && !items.length && <Empty icon="history" title="No records yet">Your attendance will appear here after your first clock-in.</Empty>}
        {!!items?.length && (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>When</th><th>Type</th><th>Office</th><th>Verified by</th></tr></thead>
            <tbody>{items.map((a) => (
              <tr key={a.id}>
                <td data-label="When">{fmtTime(a.at)}</td>
                <td data-label="Type"><Badge kind={a.type}>{a.type === 'in' ? 'Clock in' : 'Clock out'}</Badge></td>
                <td data-label="Office">{a.office?.name}</td>
                <td data-label="Verified by">{a.auto ? 'Automatic (end of day)' : a.method === 'network' ? 'Company network' : 'GPS location'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
