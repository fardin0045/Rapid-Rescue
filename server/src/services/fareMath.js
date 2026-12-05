/** Pure integer-paisa fare calculation shared by quote and future invoice services. */
export function calculateFareAmounts({
  distanceMeters,
  baseFarePaisa,
  perKmPaisa,
  minimumFarePaisa,
  commissionRateBps = 1000,
}) {
  const values = [
    distanceMeters,
    baseFarePaisa,
    perKmPaisa,
    minimumFarePaisa,
    commissionRateBps,
  ];
  if (
    !values.every(Number.isSafeInteger) ||
    values.some((value) => value < 0)
  ) {
    throw new TypeError('Fare inputs must be non-negative safe integers');
  }
  if (commissionRateBps > 10_000) {
    throw new RangeError('Commission cannot exceed 10000 basis points');
  }

  const billableKilometers = Math.ceil(distanceMeters / 1000);
  const distanceChargePaisa = billableKilometers * perKmPaisa;
  const calculatedPaisa = baseFarePaisa + distanceChargePaisa;
  const estimatedTotalPaisa = Math.max(minimumFarePaisa, calculatedPaisa);
  if (!Number.isSafeInteger(estimatedTotalPaisa)) {
    throw new RangeError('Calculated fare exceeds the safe integer range');
  }

  const estimatedCommissionPaisa = Math.round(
    (estimatedTotalPaisa * commissionRateBps) / 10_000,
  );

  return {
    billableKilometers,
    distanceChargePaisa,
    estimatedTotalPaisa,
    estimatedCommissionPaisa,
    estimatedProviderNetPaisa: estimatedTotalPaisa - estimatedCommissionPaisa,
    minimumFareApplied:
      estimatedTotalPaisa === minimumFarePaisa &&
      calculatedPaisa < minimumFarePaisa,
  };
}
