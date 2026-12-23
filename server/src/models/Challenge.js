import mongoose from 'mongoose';

// One-time liveness challenge. Mongo's TTL index removes it after expiry.
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  nonce: { type: String, required: true, unique: true },
  actions: [String],
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  usedAt: Date,
});

export const Challenge = mongoose.model('Challenge', schema);
