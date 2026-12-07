import {
  takaToUnits,
  unitsToTaka,
  calculateCommissionTaka,
} from './takaMath.js';

/** Calculate Taka-denominated platform fare and commission accurately. */
export function calculateFareAmounts({
  distanceMeters,
  baseFareTaka,
  perKmTaka,
  minimumFareTaka,
  commissionRateBps = 1000,
}) {
  if (!Number.isSafeInteger(distanceMeters) || distanceMeters < 0) {
    throw new TypeError(
      'Distance must be a non-negative safe integer in metres',
    );
  }
  const baseUnits = takaToUnits(baseFareTaka);
  const perKmUnits = takaToUnits(perKmTaka);
  const minimumUnits = takaToUnits(minimumFareTaka);
  if (
    !Number.isSafeInteger(commissionRateBps) ||
    commissionRateBps < 0 ||
    commissionRateBps > 10_000
  ) {
    throw new RangeError('Commission cannot exceed 10000 basis points');
  }
  const billableKilometers = Math.ceil(distanceMeters / 1000);
  const distanceUnits = billableKilometers * perKmUnits;
  const calculatedUnits = baseUnits + distanceUnits;
  const totalUnits = Math.max(minimumUnits, calculatedUnits);
  if (!Number.isSafeInteger(totalUnits))
    throw new RangeError('Calculated fare exceeds the safe integer range');
  const estimatedTotalTaka = unitsToTaka(totalUnits);
  const estimatedCommissionTaka = calculateCommissionTaka(
    estimatedTotalTaka,
    commissionRateBps,
  );
  return {
    billableKilometers,
    distanceChargeTaka: unitsToTaka(distanceUnits),
    estimatedTotalTaka,
    estimatedCommissionTaka,
    estimatedProviderNetTaka: unitsToTaka(
      totalUnits - takaToUnits(estimatedCommissionTaka),
    ),
    minimumFareApplied:
      totalUnits === minimumUnits && calculatedUnits < minimumUnits,
  };
}
