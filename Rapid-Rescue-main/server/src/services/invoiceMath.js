import {
  takaToUnits,
  unitsToTaka,
  calculateCommissionTaka,
  isValidTaka,
} from './takaMath.js';

/** Calculate a final BDT invoice from the accepted quote plus documented waiting time. */
export function calculateInvoiceAmounts({ quote, arrivedAt, transportingAt }) {
  if (
    !quote ||
    !isValidTaka(quote.estimatedTotalTaka) ||
    quote.estimatedTotalTaka <= 0
  ) {
    throw new TypeError(
      'A valid accepted fare quote is required to calculate an invoice',
    );
  }
  const waitingRate = quote.waitingPerMinuteTaka || 0;
  if (!isValidTaka(waitingRate))
    throw new TypeError(
      'Waiting rate must be a valid non-negative Taka amount',
    );
  const arrivalTime = arrivedAt ? new Date(arrivedAt).getTime() : NaN;
  const transportTime = transportingAt
    ? new Date(transportingAt).getTime()
    : NaN;
  const waitingSeconds =
    Number.isFinite(arrivalTime) && Number.isFinite(transportTime)
      ? Math.max(0, (transportTime - arrivalTime) / 1000)
      : 0;
  const waitingMinutes = Math.ceil(waitingSeconds / 60);
  const waitingUnits = waitingMinutes * takaToUnits(waitingRate);
  const totalUnits = takaToUnits(quote.estimatedTotalTaka) + waitingUnits;
  if (!Number.isSafeInteger(totalUnits))
    throw new RangeError('Invoice total exceeds the safe integer range');
  const finalTotalTaka = unitsToTaka(totalUnits);
  const commissionRateBps = quote.commissionRateBps ?? 1000;
  const platformCommissionTaka = calculateCommissionTaka(
    finalTotalTaka,
    commissionRateBps,
  );
  const providerNetTaka = unitsToTaka(
    totalUnits - takaToUnits(platformCommissionTaka),
  );
  const calculatedUnits =
    takaToUnits(quote.baseFareTaka || 0) +
    takaToUnits(quote.distanceChargeTaka || 0);
  const base = quote.baseFareTaka || 0;
  const distance = quote.distanceChargeTaka || 0;
  const lineItems = [
    {
      code: 'BASE',
      description: 'Ambulance base fare',
      quantity: 1,
      unitAmountTaka: base,
      totalAmountTaka: base,
    },
    {
      code: 'DISTANCE',
      description: `Distance charge (${quote.billableKilometers} billable km)`,
      quantity: 1,
      unitAmountTaka: distance,
      totalAmountTaka: distance,
    },
  ];
  if (takaToUnits(quote.estimatedTotalTaka) > calculatedUnits) {
    const adjustment = unitsToTaka(
      takaToUnits(quote.estimatedTotalTaka) - calculatedUnits,
    );
    lineItems.push({
      code: 'MINIMUM_ADJUSTMENT',
      description: 'Minimum fare adjustment',
      quantity: 1,
      unitAmountTaka: adjustment,
      totalAmountTaka: adjustment,
    });
  }
  if (waitingUnits > 0) {
    const waitingChargeTaka = unitsToTaka(waitingUnits);
    lineItems.push({
      code: 'WAITING',
      description: `Recorded waiting time (${waitingMinutes} min)`,
      quantity: waitingMinutes,
      unitAmountTaka: waitingRate,
      totalAmountTaka: waitingChargeTaka,
    });
  }
  return {
    waitingMinutes,
    waitingChargeTaka: unitsToTaka(waitingUnits),
    subtotalTaka: quote.estimatedTotalTaka,
    finalTotalTaka,
    commissionRateBps,
    platformCommissionTaka,
    providerNetTaka,
    lineItems,
  };
}
