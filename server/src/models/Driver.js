import { model, ref, enumeration, point } from './shared.js';

export const Driver = model(
  'Driver',
  {
    userId: { ...ref('User'), unique: true },
    providerId: ref('Provider'),
    ambulanceId: { ...ref('Ambulance'), unique: true },
    name: { type: String, required: true, trim: true },
    monthlySalaryTaka: { type: Number, default: 0, min: 0 },
    district: { type: String, trim: true },
    phone: { type: String, trim: true },
    licenseNumber: { type: String, trim: true },
    approval: enumeration('pending approved suspended', 'pending'),
    availability: enumeration('offline available busy', 'offline'),
    // Drivers have no GPS position until their device shares one.
    // A missing location is excluded from the 2dsphere index.
    location: { type: point, required: false },
    locationSource: enumeration('device simulation', 'device'),
    locationAccuracyMeters: Number,
    lastLocationAt: Date,
    lastLocationReceivedAt: Date,
    lastHeartbeatAt: Date,
    simulated: { type: Boolean, default: false },
    paused: { type: Boolean, default: false },
    staleFixture: { type: Boolean, default: false },
    activeAssignmentId: ref('Assignment', false),
    speed: { type: Number, default: 0.15 },
  },
  [[{ location: '2dsphere' }, {}]],
);
