import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { requireAuth, blockIfMustChangePassword } from '../middleware/auth.js';
import { badRequest, conflict } from '../lib/errors.js';
import { config } from '../config.js';
import { encryptJson } from '../lib/crypto.js';
import { isValidDescriptor, samplesAreConsistent, MIN_ENROLL_SAMPLES, MAX_ENROLL_SAMPLES } from '../lib/face.js';

const r = Router();
r.use(requireAuth, blockIfMustChangePassword);

r.get('/status', (req, res) => {
  res.json({ enrolled: !!req.user.face?.enrolledAt, enrolledAt: req.user.face?.enrolledAt ?? null });
});

const enrollSchema = z.object({
  consent: z.literal(true, { errorMap: () => ({ message: 'You must consent to face data processing.' }) }),
  descriptors: z.array(z.array(z.number())).min(MIN_ENROLL_SAMPLES).max(MAX_ENROLL_SAMPLES),
});

/**
 * One-time self-enrolment. Re-enrolling requires an admin to erase the old face first,
 * so a hijacked session cannot swap in a different person's face.
 */
r.post('/enroll', async (req, res) => {
  const { descriptors } = enrollSchema.parse(req.body);
  if (req.user.face?.enrolledAt) throw conflict('A face is already enrolled. Ask HR to reset it.', 'already_enrolled');
  if (!descriptors.every(isValidDescriptor)) throw badRequest('Invalid face data.', 'bad_descriptor');
  if (!samplesAreConsistent(descriptors, config.faceMatchThreshold)) {
    throw badRequest('The captures do not look like the same face. Retake them in good light, facing the camera.', 'inconsistent_samples');
  }
  const now = new Date();
  await User.updateOne(
    { _id: req.user._id },
    {
      $set: {
        'face.encrypted': encryptJson(descriptors, config.faceKey),
        'face.samples': descriptors.length,
        'face.enrolledAt': now,
        'face.consentAt': now,
      },
    },
  );
  res.status(201).json({ enrolled: true, enrolledAt: now });
});

export default r;
