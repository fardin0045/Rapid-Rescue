import { model, ref, enumeration } from './shared.js';

// Platform-owned rates. Providers cannot create or edit these policies.
export const PlatformFarePolicy = model(
  'PlatformFarePolicy',
  {
    ambulanceType: enumeration('basic advanced', 'basic'),
    currency: enumeration('BDT', 'BDT'),
    baseFarePaisa: { type: Number, required: true, min: 0 },
    perKmPaisa: { type: Number, required: true, min: 0 },
    minimumFarePaisa: { type: Number, required: true, min: 0 },
    waitingPerMinutePaisa: { type: Number, default: 0, min: 0 },
    commissionRateBps: { type: Number, required: true, min: 0, max: 10000, default: 1000 },
    version: { type: Number, required: true, default: 1, min: 1 },
    effectiveFrom: { type: Date, required: true, default: Date.now },
    effectiveTo: { type: Date, default: null },
    active: { type: Boolean, default: true },
    createdBy: ref('User', false),
  },
  [
    [
      { ambulanceType: 1, active: 1 },
      { unique: true, partialFilterExpression: { active: true } },
    ],
    [{ ambulanceType: 1, effectiveFrom: -1 }, {}],
  ],
);
