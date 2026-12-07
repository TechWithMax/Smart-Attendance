import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subsidiary: { type: mongoose.Schema.Types.ObjectId, ref: 'Subsidiary', index: true },
    office: { type: mongoose.Schema.Types.ObjectId, ref: 'Office' },
    type: { type: String, enum: ['in', 'out'], required: true },
    status: { type: String, enum: ['accepted', 'rejected'], required: true },
    reason: String, // set when rejected
    at: { type: Date, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD in the configured timezone
    method: { type: String, enum: ['gps', 'network', 'auto'] },
    auto: { type: Boolean, default: false }, // true = clocked out by the system at the daily cutoff
    distanceMeters: Number,
    faceDistance: Number,
    ip: String,
    gps: { lat: Number, lng: Number, accuracy: Number },
    deviceId: String,
    userAgent: String,
  },
  { timestamps: true },
);

schema.index({ user: 1, status: 1, at: -1 });
// One accepted clock-in and one accepted clock-out per person per day, enforced by the database
// so two simultaneous requests cannot both succeed.
schema.index({ user: 1, date: 1, type: 1 }, { unique: true, partialFilterExpression: { status: 'accepted' } });
schema.index({ status: 1, at: -1 }); // auto clock-out sweep
schema.index({ subsidiary: 1, date: 1 });
schema.index({ office: 1, date: 1 });

export const Attendance = mongoose.model('Attendance', schema);
