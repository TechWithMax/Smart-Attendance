import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';
import { CameraStage, punchSteps } from '../components/PhotoCapture.jsx';
import { RingLoader, Skel } from '../components/Loading.jsx';
import { Alert, fmtClock } from '../components/ui.jsx';

function deviceId() {
  try {
    let id = localStorage.getItem('att_device');
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('att_device', id); }
    return id;
  } catch { return undefined; }
}

/** One fresh GPS fix, or null. A null fix is fine: the company network can still satisfy the location rule. */
function getFix() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ fix: null, problem: 'unsupported' });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ fix: { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, timestamp: p.timestamp } }),
      (e) => resolve({ fix: null, problem: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}

// Why the phone could not give us a usable location, in plain words (iOS wording where it differs).
const GEO_HELP = {
  denied: 'Location is blocked for this site. On iPhone: Settings > Privacy & Security > Location Services > Safari Websites > While Using, and turn on Precise Location. Then in Safari tap aA > Website Settings > Location > Allow.',
  timeout: 'Your phone could not get a GPS fix in time. Move near a window or outdoors and try again.',
  unavailable: 'Your phone could not determine its location. Check that Location Services is on.',
  unsupported: 'This browser does not support location.',
};
const GPS_CODES = ['gps_unavailable', 'gps_inaccurate', 'gps_stale', 'gps_invalid'];

// "18:00" -> "6:00 PM"
const autoTime = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };

const greeting = (d) => (d.getHours() < 12 ? 'Good morning' : d.getHours() < 17 ? 'Good afternoon' : 'Good evening');

export default function Home() {
  const { user } = useAuth();
  const [info, setInfo] = useState(null); // { items, clockedIn }
  const [offices, setOffices] = useState([]);
  const [phase, setPhase] = useState('idle'); // idle | camera | review | sending | done
  const [challenge, setChallenge] = useState(null);
  const [photos, setPhotos] = useState(null);
  const [type, setType] = useState('in');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());
  const [starting, setStarting] = useState(false);

  const load = useCallback(() => api.myAttendance().then(setInfo).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); api.offices().then((d) => setOffices(d.items.filter((o) => o.active))).catch(() => {}); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  async function start(kind) {
    setError(''); setResult(null); setPhotos(null); setType(kind); setStarting(true);
    try {
      setChallenge(await api.challenge());
      setPhase('camera');
    } catch (e) { setError(e.message); } finally { setStarting(false); }
  }

  async function verify() {
    setPhase('sending');
    let geoProblem;
    try {
      const { fix: location, problem } = await getFix();
      geoProblem = problem;
      const r = await api.punch({ type, challengeId: challenge.challengeId, photos: photos.map(({ descriptor, yaw }) => ({ descriptor, yaw })), location, deviceId: deviceId() });
      setResult(r);
      setPhase('done');
      load();
    } catch (e) {
      const help = GPS_CODES.includes(e.code) && geoProblem ? ` ${GEO_HELP[geoProblem]}` : e.code === 'gps_inaccurate' ? ' On iPhone, make sure Precise Location is on for Safari Websites.' : '';
      setError(e.message + help); setPhase('idle'); load();
    }
  }

  if (!user.faceEnrolled) {
    return (
      <div className="card stack" style={{ maxWidth: 540, margin: '0 auto' }}>
        <div className="row"><span className="badge brand"><Icon name="face" size={14} /> One-time setup</span></div>
        <h1>Register your face</h1>
        <p className="muted">Before you can record attendance, take three quick photos so the system can recognise you. It takes about a minute.</p>
        <div className="privacy-note"><Icon name="shield" size={18} /><span>Your photos are not saved. Only an encrypted face template is stored, and HR can delete it at any time.</span></div>
        <Link className="btn big" to="/enroll"><Icon name="camera" /> Start registration</Link>
      </div>
    );
  }

  if (phase === 'camera' || phase === 'review') {
    return (
      <div className="card" style={{ maxWidth: 540, margin: '0 auto' }}>
        <div className="capture-head">
          <div className="step-label">{type === 'in' ? 'Clock in' : 'Clock out'}</div>
          <h1 style={{ fontSize: '1.25rem' }}>{phase === 'review' ? 'Review and verify' : 'Verify it’s you'}</h1>
        </div>
        <CameraStage key={challenge.challengeId} steps={punchSteps(challenge.actions[0])}
          onReady={(p) => { setPhotos(p); setPhase('review'); }}
          onReset={() => { setPhotos(null); setPhase('camera'); }}
          onCancel={() => { setPhase('idle'); load(); }}
          action={phase === 'review' && (
            <button className="big" onClick={verify}><Icon name="shield" /> Verify and {type === 'in' ? 'clock in' : 'clock out'}</button>
          )} />
      </div>
    );
  }

  if (phase === 'sending') {
    return <div className="card" style={{ maxWidth: 540, margin: '0 auto' }}><RingLoader icon="shield" title="Verifying…">Checking your face and location. This only takes a few seconds, so please keep this screen open.</RingLoader></div>;
  }

  const clockedIn = info?.clockedIn;
  const last = info?.items?.[0];
  const doneToday = !!(info?.today?.in && info?.today?.out); // once in and once out per day

  return (
    <div style={{ maxWidth: 540, margin: '0 auto' }}>
      {phase === 'done' && result && (
        <div className="success-panel" role="status">
          <div className="tick"><Icon name="check" size={28} /></div>
          <h2>{result.type === 'in' ? 'You’re clocked in' : 'You’re clocked out'}</h2>
          <p>{result.office.name} · {fmtClock(result.at)} · via {result.method === 'network' ? 'company network' : 'GPS'}</p>
        </div>
      )}
      <Alert>{error}</Alert>

      <div className="card clock-card">
        <div className="greet">{greeting(now)}, {user.name.split(' ')[0]}</div>
        <div className="time">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        <div className="date">{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        {info ? (
          <>
            <span className={`state-pill ${clockedIn ? 'in' : 'out'}`}><span className="dot" />{doneToday ? 'Done for today' : clockedIn ? 'Clocked in' : 'Not clocked in'}</span>
            <div className="state-sub">{doneToday ? `In ${fmtClock(info.today.in)} · Out ${fmtClock(info.today.out)}${last?.auto && last.type === 'out' ? ' (automatic)' : ''}` : last ? `Last ${last.type === 'in' ? 'clock in' : 'clock out'}${last.auto ? ' (automatic)' : ''}: ${fmtClock(last.at)}${last.office ? ` · ${last.office.name}` : ''}` : 'No attendance recorded yet'}</div>
          </>
        ) : <div className="skel-center" role="status" aria-label="Loading"><Skel w={150} h={30} r={999} /><Skel w={210} h={12} /></div>}
        <div className="cta">
          {doneToday ? (
            <p className="muted small">You have clocked in and out for today. See you tomorrow.</p>
          ) : (
            <button className="big" disabled={!info || starting} onClick={() => start(clockedIn ? 'out' : 'in')}>
              <Icon name={clockedIn ? 'logout' : 'camera'} size={22} />{starting ? 'Starting…' : clockedIn ? 'Clock out' : 'Clock in'}
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Where you can clock in</h2>
        {offices.length ? (
          <ul className="office-list" style={{ marginTop: 6 }}>
            {offices.map((o) => (
              <li key={o.id}>
                <span className="ico"><Icon name="pin" size={18} /></span>
                <span><b>{o.name}</b><span className="muted small">{o.address || o.code}{o.allowNetwork && o.allowedCidrs.length ? ' · or on the company network' : ''}</span></span>
              </li>
            ))}
          </ul>
        ) : <p className="muted small" style={{ marginTop: 6 }}>No offices have been assigned to you yet. Please contact HR.</p>}
        <p className="muted small" style={{ marginTop: 10 }}>You’ll be asked to allow your camera and location.</p>
        {info?.autoClockOut && <p className="muted small" style={{ marginTop: 6 }}>If you forget to clock out, you’re clocked out automatically at {autoTime(info.autoClockOut)}.</p>}
      </div>
    </div>
  );
}
