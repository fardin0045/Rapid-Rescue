import { model, ref, enumeration, point, Schema } from './shared.js';

export const Session = model(
  'Session',
  {
    tokenHash: {
      type: String,
      unique: true,
    },
    userId: ref('User'),
    expiresAt: Date,
  },
  [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
);

// Demo ambulance providers
