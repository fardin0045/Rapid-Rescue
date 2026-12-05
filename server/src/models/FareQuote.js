import { model, ref, enumeration, point } from './shared.js';

// Immutable platform pricing snapshot shown to a reporter and driver for a specific offer/trip.
// The MVP invoice uses the accepted route quote plus configured, recorded waiting time. A
// production meter based on verified GPS/road distance requires a separately validated trip meter.
export const FareQuote = model(
  'FareQuote',
  {
    emergencyId: ref('Emergency'),
    dispatchOfferId: ref('DispatchOffer', false),
    assignmentId: ref('Assignment', false),
    reporterId: ref('User'),
    driverId: ref('Driver'),
    providerId: ref('Provider'),
    ambulanceId: ref('Ambulance'),
    policyId: ref('PlatformFarePolicy'),
    ambulanceType: enumeration('basic advanced', 'basic'),
    currency: enumeration('BDT', 'BDT'),
    quoteReason: enumeration('DISPATCH HOSPITAL_SELECTED', 'DISPATCH'),
    quoteStatus: enumeration('OFFERED ACCEPTED DECLINED EXPIRED REVOKED SUPERSEDED', 'OFFERED'),
    destinationType: enumeration('NEAREST_HOSPITAL SELECTED_HOSPITAL MANUAL_HOSPITAL', 'NEAREST_HOSPITAL'),
    destinationHospitalId: ref('Hospital', false),
    destinationName: { type: String, required: true, trim: true, maxlength: 160 },
    destinationAddress: { type: String, default: '', maxlength: 240 },
    destinationLocation: { type: point, required: true },
    distanceMeters: { type: Number, required: true, min: 0 },
    billableKilometers: { type: Number, required: true, min: 0 },
    distanceSource: enumeration('road_route straight_line', 'straight_line'),
    baseFarePaisa: { type: Number, required: true, min: 0 },
    perKmPaisa: { type: Number, required: true, min: 0 },
    waitingPerMinutePaisa: { type: Number, default: 0, min: 0 },
    distanceChargePaisa: { type: Number, required: true, min: 0 },
    minimumFarePaisa: { type: Number, required: true, min: 0 },
    estimatedTotalPaisa: { type: Number, required: true, min: 0 },
    commissionRateBps: { type: Number, required: true, min: 0, max: 10000 },
    estimatedCommissionPaisa: { type: Number, required: true, min: 0 },
    estimatedProviderNetPaisa: { type: Number, required: true, min: 0 },
    minimumFareApplied: { type: Boolean, default: false },
    quoteNote: { type: String, default: '', maxlength: 500 },
    quotedAt: { type: Date, default: Date.now },
    expiresAt: Date,
  },
  [
    [
      { dispatchOfferId: 1 },
      { unique: true, partialFilterExpression: { dispatchOfferId: { $exists: true } } },
    ],
    [{ emergencyId: 1, createdAt: -1 }, {}],
    [{ assignmentId: 1, createdAt: -1 }, {}],
    [{ providerId: 1, createdAt: -1 }, {}],
  ],
);
