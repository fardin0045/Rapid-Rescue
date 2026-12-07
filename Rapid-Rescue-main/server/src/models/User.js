import { model, ref, enumeration, point, Schema } from './shared.js';

// User accounts
export const User = model('User', {
  currentLocation: {
    type: point,
    select: false,
  },
  locationAccuracyMeters: {
    type: Number,
    select: false,
  },
  locationRecordedAt: {
    type: Date,
    select: false,
  },
  sosRevision: {
    type: Number,
    default: 0,
  },
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  role: enumeration('reporter driver provider admin', 'reporter'),
  active: {
    type: Boolean,
    default: true,
  },
});

// Authenticated login sessions
