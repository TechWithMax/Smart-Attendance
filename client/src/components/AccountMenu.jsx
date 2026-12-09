
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  const fullName =
    user?.name ||
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.email ||
    'My Account';

  const role = (user?.role || 'employee')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  function handleLogout() {
    setOpen(false);
    logout();
  }

  return (
    <div className="account-menu" ref={menuRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="account-trigger"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Open account menu"
      >
        <span className="account-avatar">{initials || 'U'}</span>

        <span className="account-user-info">
          <strong>{fullName}</strong>
          <small>{role}</small>
        </span>

        <span aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div
          className="account-dropdown"
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            zIndex: 1000,
            minWidth: 220,
            padding: 12,
            background: 'var(--surface, #fff)',
            color: 'var(--text, #222)',
            border: '1px solid var(--border, #ddd)',
            borderRadius: 12,
            boxShadow: '0 8px 24px rgba(0,0,0,.12)',
          }}
        >
          <div style={{ padding: '8px 10px', overflowWrap: 'anywhere' }}>
            <strong>{fullName}</strong>
            {user?.email && (
              <div className="muted small">{user.email}</div>
            )}
            <div className="muted small">{role}</div>
          </div>

          <hr style={{ border: 0, borderTop: '1px solid var(--border, #ddd)', margin: '8px 0' }} />

          <button
            type="button"
            className="secondary"
            role="menuitem"
            onClick={handleLogout}
            style={{ width: '100%', textAlign: 'left' }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
