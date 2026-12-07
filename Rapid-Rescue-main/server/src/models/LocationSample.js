import { model, ref, enumeration, point, Schema } from './shared.js';

export const LocationSample = model(
  'LocationSample',
  {
    driverId: ref('Driver'),
    emergencyId: ref('Emergency', false),
    source: String,
    point,
    capturedAt: Date,
    trackingSessionId: ref('TrackingSession', false),
    receivedAt: Date,
    accuracyMeters: Number,
    headingDegrees: Number,
    speedMps: Number,
    sequence: Number,
  },
  [
    [
      { capturedAt: 1 },
      {
        expireAfterSeconds: Math.max(
          3600,
          Number(process.env.LOCATION_RETENTION_SECONDS) || 86400,
        ),
      },
    ],
  ],
);

// Hospital directory
