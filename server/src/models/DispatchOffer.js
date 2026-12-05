import { model, ref, enumeration, point, Schema } from './shared.js';

export const DispatchOffer = model(
  'DispatchOffer',
  {
    emergencyId: ref('Emergency'),
    driverId: ref('Driver'),
    fareQuoteId: ref('FareQuote', false),
    rank: Number,
    estimatedDistanceMeters: Number,
    estimatedDurationSeconds: Number,
    etaSource: String,
    status: enumeration('PENDING ACCEPTED DECLINED EXPIRED REVOKED', 'PENDING'),
    offeredAt: Date,
    expiresAt: Date,
    respondedAt: Date,
  },
  [
    [
      {
        driverId: 1,
        status: 1,
      },
      {},
    ],
    [
      {
        emergencyId: 1,
        status: 1,
      },
      {},
    ],
    [
      {
        expiresAt: 1,
        status: 1,
      },
      {},
    ],
  ],
);

// Ambulance assignments
