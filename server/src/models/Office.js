import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    subsidiary: { type: mongoose.Schema.Types.ObjectId, ref: 'Subsidiary', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    address: { type: String, trim: true, default: '' },
    location: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    radiusMeters: { type: Number, default: 150, min: 10, max: 5000 },
    // Company network: CIDR ranges (public egress IPs of the office/VPN)
    allowedCidrs: { type: [String], default: [] },
    allowGps: { type: Boolean, default: true },
    allowNetwork: { type: Boolean, default: false }, // opt-in: needs at least one range
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Office = mongoose.model('Office', schema);
