import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';

/** Full-screen branded start-up screen. After a few seconds it explains why it is slow (a sleeping server). */
export function SplashLoader({ message = 'Loading your workspace' }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 6000); return () => clearTimeout(t); }, []);
  return (
    <div className="splash" role="status" aria-live="polite">
      <img src="/brand/logo-white.png" alt="Enterprise Group" className="splash-logo" />
      <div className="bar" aria-hidden><span /></div>
      <p className="splash-msg">{message}</p>
      <p className={`splash-sub ${slow ? 'show' : ''}`}>This is taking a little longer than usual. The server may be waking up. Please keep this page open.</p>
    </div>
  );
}

/** Branded ring with an icon inside, for "working on it" panels. */
export function RingLoader({ icon = 'shield', title, children }) {
  return (
    <div className="ring-panel" role="status" aria-live="polite">
      <div className="ring"><span className="ring-spin" aria-hidden /><Icon name={icon} size={30} /></div>
      <h2>{title}</h2>
      {children && <p className="muted small">{children}</p>}
    </div>
  );
}

/* ---------- Skeleton placeholders: keep the page layout stable while data loads ---------- */
export const Skel = ({ w = '100%', h = 14, r = 8, style, className = '' }) => <span className={`skel ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden />;

export function SkeletonTable({ rows = 5 }) {
  return (
    <div className="skel-table" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div className="skel-row" key={i}>
          <span className="skel-col grow"><Skel w="55%" h={14} /><Skel w="35%" h={10} /></span>
          <Skel w={90} h={14} className="hide-sm" /><Skel w={70} h={22} r={999} /><Skel w={70} h={22} r={999} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonStats({ n = 4 }) {
  return (
    <div className="stats" role="status" aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <div className="stat" key={i}><Skel w={46} h={46} r={12} style={{ flex: 'none' }} /><div style={{ flex: 1 }}><Skel w="40%" h={26} /><Skel w="70%" h={12} style={{ marginTop: 10 }} /></div></div>
      ))}
    </div>
  );
}

export function SkeletonLines({ lines = 3 }) {
  return <div className="skel-lines" role="status" aria-label="Loading">{Array.from({ length: lines }, (_, i) => <Skel key={i} w={i === lines - 1 ? '60%' : '100%'} h={14} />)}</div>;
}
