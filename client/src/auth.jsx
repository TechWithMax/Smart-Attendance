import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import Icon from './components/Icon.jsx';
import { Modal } from './components/ui.jsx';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

// Sign out after 30 minutes without any interaction. A warning appears for the last minute.
const IDLE_MS = 30 * 60 * 1000;
const WARN_MS = 60 * 1000;
const ACTIVE_KEY = 'att_last_active';
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'wheel'];

const readActive = () => { try { return Number(sessionStorage.getItem(ACTIVE_KEY)) || 0; } catch { return 0; } };
const writeActive = (t) => { try { t ? sessionStorage.setItem(ACTIVE_KEY, String(t)) : sessionStorage.removeItem(ACTIVE_KEY); } catch { /* private mode */ } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());
  const [notice, setNotice] = useState('');
  const [warning, setWarning] = useState(null); // seconds left, or null
  const lastActive = useRef(Date.now());
  const warned = useRef(false);

  const logout = useCallback((message = '') => {
    setToken(null); writeActive(null); warned.current = false;
    setWarning(null); setUser(null); setNotice(typeof message === 'string' ? message : '');
  }, []);
  useEffect(() => setUnauthorizedHandler(() => logout()), [logout]);

  const refresh = useCallback(async () => {
    const { user } = await api.me();
    setUser(user);
    return user;
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    // A page reload must not extend an already-expired session.
    const idleFor = Date.now() - (readActive() || Date.now());
    if (idleFor >= IDLE_MS) { logout('You were signed out after 30 minutes of inactivity.'); setLoading(false); return; }
    refresh().catch(() => logout()).finally(() => setLoading(false));
  }, [refresh, logout]);

  // Inactivity watcher: only runs while signed in.
  useEffect(() => {
    if (!user) return undefined;
    const touch = () => {
      if (warned.current) return; // during the warning only the button counts
      const now = Date.now();
      if (now - lastActive.current < 1000) return; // throttle
      lastActive.current = now; writeActive(now);
    };
    const check = () => {
      const idle = Date.now() - lastActive.current;
      if (idle >= IDLE_MS) logout('You were signed out after 30 minutes of inactivity.');
      else if (idle >= IDLE_MS - WARN_MS) { warned.current = true; setWarning(Math.max(1, Math.ceil((IDLE_MS - idle) / 1000))); }
    };
    lastActive.current = Date.now(); writeActive(lastActive.current);
    EVENTS.forEach((e) => window.addEventListener(e, touch, { passive: true, capture: true }));
    const timer = setInterval(check, 1000);
    const onVisible = () => document.visibilityState === 'visible' && check(); // phones freeze timers while locked
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, logout]);

  const stay = () => { warned.current = false; lastActive.current = Date.now(); writeActive(lastActive.current); setWarning(null); };

  const login = async (email, password) => {
    const { token, user } = await api.login(email, password);
    setToken(token);
    setNotice('');
    setUser(user);
    return user;
  };

  const isAdmin = user?.role === 'super_admin' || user?.role === 'hr_admin';
  return (
    <Ctx.Provider value={{ user, loading, login, logout: () => logout(), refresh, isAdmin, notice, clearNotice: () => setNotice('') }}>
      {children}
      {user && warning !== null && (
        <Modal title="Are you still there?" onClose={stay}>
          <div className="stack">
            <div className="alert warn" role="alert"><Icon name="clock" size={18} /><div>For your security you will be signed out in <b>{warning}</b> second{warning === 1 ? '' : 's'} because of inactivity.</div></div>
            <div className="row">
              <button className="grow" onClick={stay}>Stay signed in</button>
              <button className="secondary grow" onClick={() => logout()}>Sign out now</button>
            </div>
          </div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}
