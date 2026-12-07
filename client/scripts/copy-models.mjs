// Copies the face-api model weights (shipped inside the npm package) into public/models,
// so the app never depends on a third-party CDN.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, '..', 'node_modules', '@vladmandic', 'face-api', 'model');
const dst = path.join(root, '..', 'public', 'models');
const NEEDED = ['tiny_face_detector_model', 'face_landmark_68_model', 'face_recognition_model', 'face_expression_model'];

fs.mkdirSync(dst, { recursive: true });
for (const name of NEEDED) {
  for (const ext of ['-weights_manifest.json', '.bin']) {
    fs.copyFileSync(path.join(src, name + ext), path.join(dst, name + ext));
  }
}
console.log('Copied face models to public/models');
