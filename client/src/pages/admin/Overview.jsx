import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import Icon from '../../components/Icon.jsx';
import { SkeletonLines, SkeletonStats } from '../../components/Loading.jsx';
import { Alert, Badge, Empty, PageHeader, fmtClock } from   '../../components/ui.jsx';
import { localToday } from '../../dates.js';

function Stat({ icon, label, value, sub, tone = '' }) {
  return (
    <div className={`stat ${tone}`}>
      <span className="stat-ico"><Icon name={icon} size={22} /></span>
      <div><div className="stat-num">{value ?? '—'}</div><div className="stat-label">{label}</div>{sub && <div className="stat-sub">{sub}</div>}</div>
    </div>
  );
}

export default function Overview() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = localToday();
    const day = { from: t, to: t, limit: 1 };
    Promise.all([
      api.report({ ...day, type: 'in' }),
      api.report({ ...day, type: 'out' }),
      api.report({ ...day, status: 'rejected' }),
      api.users({ limit: 1 }),
      api.users({ face: 'pending', limit: 1 }),
      api.offices(),
      api.report({ from: t, to: t, limit: 8 }),
    ]).then(([ins, outs, rej, emps, pending, offices, recent]) => setD({
      ins: ins.total, outs: outs.total, rejected: rej.total, employees: emps.total, pending: pending.total,
      offices: offices.items.filter((o) => o.active).length, recent: recent.items,
    })).catch((e) => setError(e.message));
  }, []);

  const pct = d && d.employees ? Math.min(100, Math.round((d.ins / d.employees) * 100)) : 0;
  const now = new Date();
  return (
    <div>
      <PageHeader title={`Welcome, ${user.name.split(' ')[0]}`}
        subtitle={`${now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${user.role === 'super_admin' ? 'All subsidiaries' : 'Your subsidiary'}`}>
        <Link className="btn secondary" to="/reports"><Icon name="chart" size={18} /> Reports</Link>
        <Link className="btn" to="/employees"><Icon name="plus" size={18} /> Add employee</Link>
      </PageHeader>
      <Alert>{error}</Alert>
      {!d && !error && (
        <>
          <SkeletonStats />
          <div className="grid-2"><div className="card"><SkeletonLines lines={5} /></div><div className="card"><SkeletonLines lines={4} /></div></div>
        </>
      )}
      {d && (
        <>
          <div className="stats">
            <Stat icon="check" tone="ok" label="Clocked in today" value={d.ins} sub={d.employees ? `${pct}% of ${d.employees} employees` : undefined} />
            <Stat icon="logout" tone="warn" label="Clocked out today" value={d.outs} sub={d.ins > d.outs ? `${d.ins - d.outs} still in` : undefined} />
            <Stat icon="alert" tone={d.rejected ? 'bad' : ''} label="Rejected attempts today" value={d.rejected} sub={d.rejected ? 'Review in reports' : 'None so far'} />
            <Stat icon="face" tone={d.pending ? 'warn' : 'ok'} label="Face not registered" value={d.pending} sub={`of ${d.employees} employees`} />
          </div>

          <div className="grid-2">
            <section className="card">
              <div className="row spread" style={{ marginBottom: 6 }}><h2>Today’s attendance</h2><Link to="/reports" className="small">View all</Link></div>
              <div className="progress" role="img" aria-label={`${pct}% of employees clocked in today`}><span style={{ width: `${pct}%` }} /></div>
              <div className="row spread small muted" style={{ margin: '6px 0 12px' }}><span>{d.ins} in</span><span>{Math.max(0, d.employees - d.ins)} not yet in</span></div>
              {!d.recent.length ? <Empty icon="history" title="No activity yet today">Clock-ins will appear here as they happen.</Empty> : (
                <ul className="feed">
                  {d.recent.map((a) => (
                    <li key={a.id}>
                      <span className={`feed-ico ${a.type}`}><Icon name={a.type === 'in' ? 'check' : 'logout'} size={16} /></span>
                      <span className="feed-main"><b>{a.user?.name}</b><span className="muted small">{a.type === 'in' ? 'clocked in' : a.auto ? 'auto clocked out' : 'clocked out'} · {a.office?.name}</span></span>
                      <span className="feed-time">{fmtClock(a.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card">
              <h2 style={{ marginBottom: 6 }}>Quick actions</h2>
              <div className="actions-list">
                <Link to="/employees"><span className="ico"><Icon name="users" size={20} /></span><span><b>Manage employees</b><span className="muted small">Add, import or reset people</span></span><Icon name="chevron" size={16} className="go" /></Link>
                <Link to="/offices"><span className="ico"><Icon name="building" size={20} /></span><span><b>{d.offices} active {d.offices === 1 ? 'office' : 'offices'}</b><span className="muted small">GPS areas and network ranges</span></span><Icon name="chevron" size={16} className="go" /></Link>
                <Link to="/reports"><span className="ico"><Icon name="download" size={20} /></span><span><b>Export attendance</b><span className="muted small">Filter by date and office, download CSV</span></span><Icon name="chevron" size={16} className="go" /></Link>
              </div>
              {d.pending > 0 && <div style={{ marginTop: 14 }}><Badge kind="warn"><Icon name="info" size={14} /> {d.pending} employee{d.pending === 1 ? '' : 's'} still need to register their face</Badge></div>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
