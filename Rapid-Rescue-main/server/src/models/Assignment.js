import { model, ref, enumeration, point, Schema } from './shared.js';

export const Assignment = model(
  'Assignment',
  {
    emergencyId: ref('Emergency'),
    driverId: ref('Driver'),
    ambulanceId: ref('Ambulance'),
    providerId: ref('Provider'),
    fareQuoteId: ref('FareQuote', false),
    invoiceId: ref('Invoice', false),
    active: {
      type: Boolean,
      default: true,
    },
    status: enumeration(
      'ASSIGNED EN_ROUTE ARRIVED TRANSPORTING COMPLETED CANCELLED',
      'ASSIGNED',
    ),
    trackingRevision: {
      type: Number,
      default: 0,
    },
    acceptedAt: Date,
    enRouteAt: Date,
    arrivedAt: Date,
    transportingAt: Date,
    completedAt: Date,
    selectedHospitalId: ref('Hospital', false),
    destinationHospital: {
      type: Schema.Types.Mixed,
    },
  },
  [
    [{ emergencyId: 1 }, { unique: true }],
    [
      { driverId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          active: true,
        },
      },
    ],
    [
      { ambulanceId: 1 },
      {
        unique: true,
        partialFilterExpression: {
          active: true,
        },
      },
    ],
  ],
);

// Incident event history
