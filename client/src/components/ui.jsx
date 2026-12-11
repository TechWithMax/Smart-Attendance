
import React from 'react';


export function fmtTime(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Africa/Accra',
  }).format(date);
}


export function Alert({ children, kind = 'bad' }) {
  if (!children) return null;

  return (
    <div className={`alert alert-${kind}`} role="alert">
      {children}
    </div>
  );
}

export function Badge({ children, kind = '' }) {
  return (
    <span className={`badge ${kind ? `badge-${kind}` : ''}`}>
      {children}
    </span>
  );
}

export function Empty({ icon, title, children }) {
  return (
    <div className="empty-state">
      {icon && (
        <div className="empty-icon">
          <span>{icon}</span>
        </div>
      )}
      {title && <h3>{title}</h3>}
      {children && <p>{children}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="page-header-actions">{children}</div>}
    </div>
  );
}

export function fmtClock(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Africa/Accra'
  }).format(date);
}


export function Modal({ title, onClose, children }) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        background: 'rgba(0, 0, 0, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-modal-title"
        style={{
          width: '100%',
          maxWidth: 440,
          background: 'var(--surface, white)',
          color: 'var(--text, #222)',
          borderRadius: 14,
          padding: 24,
          boxShadow: '0 12px 40px rgba(0,0,0,.2)',
        }}
      >
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="app-modal-title">{title}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close dialog"
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          {children}
        </div>
      </div>
    </div>
  );
}


export function Field({ label, hint, children }) {
  return (
    <div className="field">
      {label && <label className="field-label">{label}</label>}
      {children}
      {hint && <p className="hint-text">{hint}</p>}
    </div>
  );
}

export function Pager({ page = 1, total = 0, limit = 50, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));

  if (total <= limit || limit <= 0) return null;

  return (
    <div className="pager">
      <span className="muted small">
        Showing {((page - 1) * limit) + 1}–{Math.min(page * limit, total)} of {total}
      </span>

      <div className="row">
        <button
          type="button"
          className="secondary sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>

        <span className="small">
          Page {page} of {pages}
        </span>

        <button
          type="button"
          className="secondary sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}


