import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import AccountMenu from './AccountMenu.jsx';
import Icon from './Icon.jsx';

const Footer = () => <footer className="footer">© {new Date().getFullYear()} Enterprise Group · Your Advantage</footer>;

/* ---------- Employee layout: phone-first top bar + tabs ---------- */
function EmployeeLayout() {
  return (
    <div className="app">
      <header className="appbar">
        <div className="appbar-in">
          <Link to="/" aria-label="Enterprise Group — home"><img className="brand-logo" src="/brand/logo.png" alt="Enterprise Group" /></Link>
          <AccountMenu />
        </div>
      </header>
      <div className="tabs-wrap">
        <nav className="tabs" aria-label="Main">
          <NavLink to="/clock"><Icon name="clock" size={18} />Clock in/out</NavLink>
          <NavLink to="/history"><Icon name="history" size={18} />My history</NavLink>
        </nav>
      </div>
      <main className="page"><Outlet /></main>
      <Footer />
    </div>
  );
}

/* ---------- Admin layout: full-width workspace with a sidebar ---------- */
function NavItem({ to, icon, label, end }) {
  return <NavLink to={to} end={end} className="side-link"><Icon name={icon} size={19} /><span>{label}</span></NavLink>;
}

function AdminLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open]);

  return (
    <div className="admin-shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Sidebar">
        <div className="side-brand">
          <Link to="/" aria-label="Enterprise Group — dashboard"><img src="/brand/logo-white.png" alt="Enterprise Group" /></Link>
          <button className="icon-btn side-close" aria-label="Close menu" onClick={() => setOpen(false)}><Icon name="x" /></button>
        </div>
        <nav className="side-nav" aria-label="Main">
          <div className="side-label">Overview</div>
          <NavItem to="/" end icon="grid" label="Dashboard" />
          <NavItem to="/reports" icon="chart" label="Attendance reports" />
          <div className="side-label">Manage</div>
          <NavItem to="/employees" icon="users" label="Employees" />
          <NavItem to="/offices" icon="building" label="Offices" />
          {user.role === 'super_admin' && <NavItem to="/subsidiaries" icon="layers" label="Subsidiaries" />}
          <div className="side-label">My attendance</div>
          <NavItem to="/clock" icon="clock" label="Clock in/out" />
          <NavItem to="/history" icon="history" label="My history" />
        </nav>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button className="icon-btn topbar-menu" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Icon name="menu" size={24} /></button>
            <Link to="/" className="topbar-brand" aria-label="Enterprise Group — dashboard"><img src="/brand/logo.png" alt="Enterprise Group" /></Link>
            <span className="topbar-date">{new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
          <AccountMenu />
        </header>
        <main className="admin-page"><Outlet /></main>
        <Footer />
      </div>
    </div>
  );
}

export default function Layout() {
  const { isAdmin } = useAuth();
  return isAdmin ? <AdminLayout /> : <EmployeeLayout />;
}
