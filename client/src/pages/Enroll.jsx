import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Icon from '../components/Icon.jsx';
import { CameraStage, enrollSteps } from '../components/PhotoCapture.jsx';
import { Alert } from '../components/ui.jsx';

export default function Enroll() {
  const { user, refresh } = useAuth();
  const nav = useNavigate();
  const [consent, setConsent] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');
  const [run, setRun] = useState(0);
  const [photos, setPhotos] = useState(null);
  const [saving, setSaving] = useState(false);

  if (user.faceEnrolled) {
    return (
      <div className="card stack" style={{ maxWidth: 540, margin: '0 auto' }}>
        <span className="badge ok" style={{ alignSelf: 'flex-start' }}><Icon name="check" size={14} /> Registered</span>
        <h1>Your face is registered</h1>
        <p className="muted">If your appearance has changed or recognition keeps failing, ask HR to reset it so you can register again.</p>
      </div>
    );
  }

  async function save() {
    setSaving(true);
    try {
      await api.enroll(photos.map((p) => p.descriptor));
      await refresh();
      nav('/clock');
    } catch (e) { setError(e.message); setStarted(false); setPhotos(null); setRun((n) => n + 1); } finally { setSaving(false); }
  }

  if (started) {
    return (
      <div className="card" style={{ maxWidth: 540, margin: '0 auto' }}>
        <div className="capture-head"><div className="step-label">Registration</div><h1 style={{ fontSize: '1.25rem' }}>{photos ? 'Review your photos' : 'Register your face'}</h1></div>
        <CameraStage key={run} steps={enrollSteps} busyLabel={saving} onReady={setPhotos} onReset={() => setPhotos(null)}
          onCancel={() => { setStarted(false); setPhotos(null); setRun((n) => n + 1); }}
          action={<>
            <p className="muted small" style={{ textAlign: 'center' }}>Your photos are not saved. Only an encrypted face template is stored.</p>
            <button className="big" disabled={saving} onClick={save}><Icon name="shield" />{saving ? 'Saving…' : 'Save my face'}</button>
          </>} />
      </div>
    );
  }

  return (
    <div className="card stack" style={{ maxWidth: 540, margin: '0 auto' }}>
      <div><h1>Register your face</h1><p className="muted" style={{ marginTop: 4 }}>You’ll take three photos facing the camera. Use a well-lit place and remove sunglasses.</p></div>
      <Alert>{error}</Alert>
      <div className="privacy-note"><Icon name="shield" size={18} />
        <span><b>How your face is used.</b> Each photo is converted on your phone into a numeric template. The photos themselves are not uploaded or kept. The template is stored encrypted and is used only to confirm it is you when you clock in or out. HR can delete it at any time.</span>
      </div>
      <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>I agree to my face template being stored and used for attendance.</span></label>
      <button className="big" disabled={!consent} onClick={() => { setError(''); setStarted(true); }}><Icon name="camera" />Start</button>
    </div>
  );
}
