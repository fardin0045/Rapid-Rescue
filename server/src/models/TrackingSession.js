import { model, ref, enumeration, point, Schema } from './shared.js';

export const TrackingSession = model('TrackingSession', {
  assignmentId: {
    ...ref('Assignment'),
    unique: true,
  },
  emergencyId: ref('Emergency'),
  driverId: ref('Driver'),
  mode: enumeration('simulation device_gps', 'simulation'),
  phase: enumeration('to_incident to_hospital', 'to_incident'),
  status: enumeration(
    'ready running paused stopped stale route_unavailable arrived ended',
    'ready',
  ),
  startedAt: Date,
  endedAt: Date,
  lastUpdateAt: Date,
  lastDeviceAt: Date,
  latestLocation: point,
  accuracyMeters: Number,
  headingDegrees: Number,
  speedMps: Number,
  lastSequence: {
    type: Number,
    default: 0,
  },
  progressMeters: {
    type: Number,
    default: 0,
  },
  remainingDistanceMeters: Number,
  etaSeconds: Number,
  route: Schema.Types.Mixed,
  routeError: String,
  routeRequestedAt: Date,
  routeVersion: {
    type: Number,
    default: 0,
  },
  etaUpdatedAt: Date,
  speedScale: {
    type: Number,
    default: 1,
  },
  trafficFactor: {
    type: Number,
    default: 1,
  },
  lastTickAt: Date,
  dropoutUntil: Date,
  delayedUntil: Date,
  sharingState: {
    type: String,
    default: 'not_started',
  },
  lastRequestId: String,
  revision: {
    type: Number,
    default: 0,
  },
});
