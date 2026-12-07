import mongoose from 'mongoose';

export const ROLES = ['super_admin', 'hr_admin', 'employee'];

const schema = new mongoose.Schema(
  {
    employeeId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    mustChangePassword: { type: Boolean, default: true },
    role: { type: String, enum: ROLES, default: 'employee', index: true },
    // null for super_admin (group-wide)
    subsidiary: { type: mongoose.Schema.Types.ObjectId, ref: 'Subsidiary', index: true },
    offices: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Office' }],
    active: { type: Boolean, default: true },
    // Face templates are AES-256-GCM encrypted; never returned by the API.
    face: {
      encrypted: { type: String, select: false },
      samples: { type: Number, default: 0 },
      enrolledAt: Date,
      consentAt: Date,
    },
  },
  { timestamps: true },
);

schema.virtual('faceEnrolled').get(function () {
  return !!this.face?.enrolledAt;
});

export const User = mongoose.model('User', schema);
