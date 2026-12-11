import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../auth.jsx';
import { api } from '../../../api.js';
import { useDebounce } from './hooks/useDebounce.js';
import useEmployees from './hooks/useEmployees.js';
import Icon from '../../../components/Icon.jsx';
import SkeletonTable from '../../../components/SkeletonTable.jsx';
import EmployeeRow from './EmployeeRow.jsx';
import UserForm from './UserForm.jsx';
import CredentialsModal from './CredentialsModal.jsx';
import ImportEmployeesModal from './ImportEmployeesModal.jsx';
import { Alert, Empty, PageHeader, Pager } from '../../../components/ui.jsx';

export default function Employees() {
  const { user } = useAuth();
  const isSuper = user?.role === 'super_admin';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [credentials, setCredentials] = useState(null);
  const [importing, setImporting] = useState(false);
  const [subsidiaries, setSubsidiaries] = useState([]);
  const [offices, setOffices] = useState([]);
  const [filters, setFilters] = useState({ subsidiary: '', role: '', face: '', office: '' });
  const [actionError, setActionError] = useState('');
  const debouncedSearch = useDebounce(search);
  const query = useMemo(() => ({ q: debouncedSearch, page, ...filters }), [debouncedSearch, page, filters]);
  const { data, loading, error, reload } = useEmployees(query, page);

  useEffect(() => {
    api.subsidiaries().then((x) => setSubsidiaries(x.items || [])).catch((e) => setActionError(e.message));
    api.offices().then((x) => setOffices(x.items || [])).catch((e) => setActionError(e.message));
  }, []);

  const subsidiaryName = useCallback((id) => subsidiaries.find((s) => s.id === id)?.name || '—', [subsidiaries]);
  const openEdit = (employee) => setEditing({ ...employee, offices: employee.offices || [] });
  const changeFilter = (key, value) => { setPage(1); setFilters((f) => ({ ...f, [key]: value })); };

  async function resetPassword(employee) {
    if (!window.confirm(`Reset the password for ${employee.name}?`)) return;
    setActionError('');
    try {
      const result = await api.resetPassword(employee.id);
      setCredentials([{ employeeId: employee.employeeId, email: employee.email, temporaryPassword: result.temporaryPassword }]);
    } catch (e) { setActionError(e.message); }
  }

  async function eraseFace(employee) {
    if (!window.confirm(`Erase the registered face data for ${employee.name}? They will need to enrol again.`)) return;
    setActionError('');
    try { await api.eraseFace(employee.id); await reload(); }
    catch (e) { setActionError(e.message); }
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / (data.limit || 50)));

  return <div className="employees-page">
    <PageHeader title="Employees" subtitle="Create employee accounts, assign offices and manage access.">
      <button type="button" className="secondary" onClick={() => setImporting(true)}><Icon name="upload" size={18}/> Import CSV</button>
      <button type="button" onClick={() => setEditing({})}><Icon name="plus" size={18}/> Add employee</button>
    </PageHeader>
    <Alert>{actionError || error}</Alert>
    <div className="card">
      <div className="filters employee-filters">
        <label className="employee-search">Search employees<input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Name, employee ID or email" /></label>
        {isSuper && <label>Subsidiary<select value={filters.subsidiary} onChange={(e) => changeFilter('subsidiary', e.target.value)}><option value="">All subsidiaries</option>{subsidiaries.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <label>Role<select value={filters.role} onChange={(e) => changeFilter('role', e.target.value)}><option value="">All roles</option><option value="employee">Employee</option><option value="hr_admin">HR administrator</option><option value="super_admin">Super admin</option></select></label>
        <label>Face enrolment<select value={filters.face} onChange={(e) => changeFilter('face', e.target.value)}><option value="">All</option><option value="registered">Registered</option><option value="pending">Not registered</option></select></label>
        <label>Office<select value={filters.office} onChange={(e) => changeFilter('office', e.target.value)}><option value="">All offices</option>{offices.filter((o) => !filters.subsidiary || o.subsidiary === filters.subsidiary).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      </div>
      {loading ? <SkeletonTable rows={5}/> : data.items?.length ? <div className="table-wrap"><table className="rtable"><thead><tr><th>Employee</th><th>Subsidiary</th><th>Offices</th><th>Face</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.items.map((employee) => <EmployeeRow key={employee.id} employee={employee} subsidiaryName={subsidiaryName(employee.subsidiary)} onEdit={openEdit} onResetPassword={resetPassword} onEraseFace={eraseFace} canManage={isSuper || employee.role === 'employee'}/>)}</tbody></table></div> : <Empty icon="users" title="No employees found">Try changing your search or filters, or add a new employee.</Empty>}
      {!loading && <Pager page={page} total={data.total || 0} limit={data.limit || 50} onPage={setPage}/>}
      {!loading && data.total > 0 && <p className="muted small employee-count">Page {page} of {totalPages} · {data.total} employee{data.total === 1 ? '' : 's'}</p>}
    </div>
    {editing && <UserForm initialData={editing} user={user} onClose={() => setEditing(null)} onSaved={() => { reload(); if (editing.id) setEditing(null); }}/ >}
    {credentials && <CredentialsModal rows={credentials} onClose={() => setCredentials(null)}/>}
    {importing && <ImportEmployeesModal onClose={() => setImporting(false)} onDone={reload}/>}
  </div>;
}
