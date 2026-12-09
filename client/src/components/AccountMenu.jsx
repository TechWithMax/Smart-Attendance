import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function AccountMenu() {
  const { user, logout } = useAuth();

  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);

  /* --------------------------------------------------
   * User Information
   * -------------------------------------------------- */

  const fullName = useMemo(() => {
    return (
      user?.name ||
      user?.fullName ||
      [user?.firstName, user?.lastName]
        .filter(Boolean)
        .join(' ') ||
      user?.email ||
      'My Account'
    );
  }, [user]);

  const role = useMemo(() => {
    return (user?.role || 'employee')
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }, [user]);

  const initials = useMemo(() => {
    return (
      fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase() || 'U'
    );
  }, [fullName]);

  /* --------------------------------------------------
   * Actions
   * -------------------------------------------------- */

  const toggleMenu = useCallback(() => {
    setOpen((prev) => !prev);
  }, []);

  const closeMenu = useCallback(() => {
    setOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    closeMenu();
    logout();
  }, [closeMenu, logout]);

  /* --------------------------------------------------
   * Outside Click + ESC Handling
   * -------------------------------------------------- */

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        closeMenu();
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    };

    document.addEventListener(
      'mousedown',
      handleOutsideClick
    );
    document.addEventListener(
      'keydown',
      handleEscape
    );

    return () => {
      document.removeEventListener(
        'mousedown',
        handleOutsideClick
      );
      document.removeEventListener(
        'keydown',
        handleEscape
      );
    };
  }, [closeMenu]);

  /* --------------------------------------------------
   * Render
   * -------------------------------------------------- */

  return (
    <div
      ref={menuRef}
      className="account-menu"
      style={{ position: 'relative' }}
    >
      <button
        type="button"
        className="account-trigger"
        onClick={toggleMenu}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open account menu"
      >
        <span className="account-avatar">
          {initials}
        </span>

        <span className="account-user-info">
          <strong>{fullName}</strong>
          <small>{role}</small>
        </span>

        <span aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div
          className="account-dropdown"
          role="menu"
          aria-label="Account options"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: 0,
            zIndex: 1000,
            minWidth: 220,
            padding: 12,
            borderRadius: 12,
            background: 'var(--surface, #fff)',
            color: 'var(--text, #222)',
            border: '1px solid var(--border, #ddd)',
            boxShadow:
              '0 8px 24px rgba(0, 0, 0, 0.12)',
          }}
        >
          <div
            className="account-details"
            style={{
              padding: '8px 10px',
              overflowWrap: 'anywhere',
            }}
          >
            <strong>{fullName}</strong>

            {user?.email && (
              <div className="muted small">
                {user.email}
              </div>
            )}

            <div className="muted small">
              {role}
            </div>
          </div>

          <hr
            style={{
              border: 0,
              margin: '8px 0',
              borderTop:
                '1px solid var(--border, #ddd)',
            }}
          />

          <button
            type="button"
            role="menuitem"
            className="secondary"
            onClick={handleLogout}
            style={{
              width: '100%',
              textAlign: 'left',
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}