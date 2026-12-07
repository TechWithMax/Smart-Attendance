import { analyze } from './pose.js';

let loading = null;
let faceapi = null;

/** Loads the face models once (served from /models, no CDN). */
export function loadModels() {
  if (!loading) {
    loading = (async () => {
      faceapi = await import('@vladmandic/face-api'); // on demand, keeps sign-in light
      const url = '/models';
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(url),
        faceapi.nets.faceLandmark68Net.loadFromUri(url),
        faceapi.nets.faceRecognitionNet.loadFromUri(url),
      ]);
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/**
 * Analyse ONE still frame (a canvas). Slow-phone friendly: no real-time loop.
 * Returns { ok, reason?, yaw?, descriptor? }.
 */
export async function analyzeStill(canvas) {
  await loadModels();
  const w = canvas.width;
  const h = canvas.height;
  // Larger input + lower threshold than a live loop would use: this runs once per photo.
  const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.4 });
  const all = await faceapi.detectAllFaces(canvas, opts).withFaceLandmarks().withFaceDescriptors();
  if (all.length === 0) return { ok: false, reason: 'No face found. Face the camera in good light and keep your whole face in view.' };
  if (all.length > 1) return { ok: false, reason: 'More than one face found. Only you should be in view.' };
  const r = all[0];
  const b = r.detection.box;
  if (b.width < w * 0.2) return { ok: false, reason: 'Your face is too small. Move closer.' };
  const slack = 0.03; // allow the box to slightly overshoot the frame
  if (b.x < -w * slack || b.y < -h * slack || b.x + b.width > w * (1 + slack) || b.y + b.height > h * (1 + slack)) {
    return { ok: false, reason: 'Keep your whole face inside the frame.' };
  }
  const { yaw } = analyze(r.landmarks.positions);
  return { ok: true, yaw, descriptor: Array.from(r.descriptor) };
}
