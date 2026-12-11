import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../auth.jsx";
import AccountMenu from "./AccountMenu.jsx";
import Icon from "./Icon.jsx";

/* ==========================================
   Shared Components
========================================== */

const Footer = () => (
  <footer className="footer">
    © {new Date().getFullYear()} Enterprise Group · Your Advantage
  </footer>
);

/* ==========================================
   Employee Layout
========================================== */

function EmployeeLayout() {
  return (
    <div className="app">
      <header className="appbar">
        <div className="appbar-in">
          <Link to="/" aria-label="Enterprise Group home">
            <img
              className="brand-logo"
              src="/brand/logo.png"
              alt="Enterprise Group"
            />
          </Link>

          <AccountMenu />
        </div>
      </header>

      <div className="tabs-wrap">
        <nav className="tabs" aria-label="Main navigation">
          <NavLink to="/clock">
            <Icon name="clock" size={18} />
            Clock in/out
          </NavLink>

          <NavLink to="/history">
            <Icon name="history" size={18} />
            My history
          </NavLink>
        </nav>
      </div>

      <main className="page">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}

/* ==========================================
   Admin Navigation Item
========================================== */

function NavItem({ to, icon, label, end = false }) {
  return (
    <NavLink to={to} end={end} className="side-link">
      <Icon name={icon} size={19} />
      <span>{label}</span>
    </NavLink>
  );
}

/* ==========================================
   Admin Layout
========================================== */

function AdminLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const [open, setOpen] = useState(false);

  // Close sidebar whenever route changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Handle Escape key + page scroll lock
  useEffect(() => {
    if (!open) {
      document.body.style.overflow = "";
      return;
    }

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [open]);

  const today = new Date().toLocaleDateString([], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const displayName = user?.name || 'User';
const displayEmail = user?.email || '';
const displayRole = (user?.role || 'employee')
  .replaceAll('_', ' ')
  .replace(/\b\w/g, (char) => char.toUpperCase());

const initials = displayName
  .trim()
  .split(/\s+/)
  .slice(0, 2)
  .map((part) => part[0])
  .join('')
  .toUpperCase();

  return (
    <div className="admin-shell">
      {open && (
        <div
          className="scrim"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}

      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Sidebar">
        <div className="side-brand">
          <Link to="/" aria-label="Enterprise Group dashboard">
            <img src="/brand/logo-white.png" alt="Enterprise Group" />
          </Link>

          <button
            type="button"
            className="icon-btn side-close"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          >
            <Icon name="x" />
          </button>
        </div>

        <nav className="side-nav" aria-label="Main navigation">
          <div className="side-label">Overview</div>

          <NavItem to="/" end icon="grid" label="Dashboard" />

          <NavItem to="/reports" icon="chart" label="Attendance reports" />

          <div className="side-label">Manage</div>

          <NavItem to="/employees" icon="users" label="Employees" />

          <NavItem to="/offices" icon="building" label="Offices" />

          {user?.role === "super_admin" && (
            <NavItem to="/subsidiaries" icon="layers" label="Subsidiaries" />
          )}

          <div className="side-label">My attendance</div>

          <NavItem to="/clock" icon="clock" label="Clock in/out" />

          <NavItem to="/history" icon="history" label="My history" />
        </nav>

        <div className="sidebar-user">
          <div className="sidebar-user-avatar">{initials || "U"}</div>

          <div className="sidebar-user-info">
            <strong title={displayName}>{displayName}</strong>

            <span title={displayEmail}>{displayEmail}</span>

            <small>{displayRole}</small>
          </div>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn topbar-menu"
              aria-label="Open menu"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Icon name="menu" size={24} />
            </button>

            <Link
              to="/"
              className="topbar-brand"
              aria-label="Enterprise Group dashboard"
            >
              <img src="/brand/logo.png" alt="Enterprise Group" />
            </Link>

            <span className="topbar-date">{today}</span>
          </div>

          <AccountMenu />
        </header>

        <main className="admin-page">
          <Outlet />
        </main>

        <Footer />
      </div>
    </div>
  );


}

/* ==========================================
   Root Layout
========================================== */

export default function Layout() {
  const { isAdmin } = useAuth();

  return isAdmin ? <AdminLayout /> : <EmployeeLayout />;
}
