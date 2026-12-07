import { model, ref, enumeration, point, Schema } from './shared.js';

export const states =
  'CREATED SEARCHING OFFERED ASSIGNED EN_ROUTE ARRIVED TRANSPORTING COMPLETED CANCELLED UNFULFILLED';

export const Emergency = model(
  'Emergency',
  {
    reporterId: ref('User'),
    idempotencyKey: {
      type: String,
      required: true,
    },
    incidentLocation: {
      type: point,
      required: true,
    },
    accuracyMeters: Number,
    locationSource: enumeration('device manual simulation', 'manual'),
    locationRecordedAt: Date,
    incidentType: {
      type: String,
      default: 'Emergency assistance',
    },
    notes: String,
    landmark: String,
    district: String,
    preferredHospitalId: ref('Hospital', false),
    preferredHospital: Schema.Types.Mixed,
    state: enumeration(states, 'CREATED'),
    activeOfferId: ref('DispatchOffer', false),
    assignedDriverId: ref('Driver', false),
    assignmentId: ref('Assignment', false),
    currentSearchRadiusMeters: Number,
    revision: {
      type: Number,
      default: 0,
    },
    cancelledAt: Date,
    cancelReason: String,
  },
  [
    [
      {
        reporterId: 1,
        idempotencyKey: 1,
      },
      { unique: true },
    ],
    [{ incidentLocation: '2dsphere' }, {}],
  ],
);

// Driver dispatch offers
