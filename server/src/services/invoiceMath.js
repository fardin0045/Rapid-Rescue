/**
 * Calculate the final MVP invoice from an accepted fare quote plus configured
 * waiting time measured between the driver's ARRIVED and TRANSPORTING stages.
 * All currency values are integer paisa.
 */
export function calculateInvoiceAmounts({ quote, arrivedAt, transportingAt }) {
  if (!quote || !Number.isSafeInteger(quote.estimatedTotalPaisa) || quote.estimatedTotalPaisa < 1) {
    throw new TypeError('A valid accepted fare quote is required to calculate an invoice');
  }
  const waitingRate = quote.waitingPerMinutePaisa || 0;
  if (!Number.isSafeInteger(waitingRate) || waitingRate < 0) {
    throw new TypeError('Waiting rate must be a non-negative integer paisa amount');
  }
  const arrivalTime = arrivedAt ? new Date(arrivedAt).getTime() : NaN;
  const transportTime = transportingAt ? new Date(transportingAt).getTime() : NaN;
  const waitingSeconds = Number.isFinite(arrivalTime) && Number.isFinite(transportTime)
    ? Math.max(0, (transportTime - arrivalTime) / 1000)
    : 0;
  const waitingMinutes = Math.ceil(waitingSeconds / 60);
  const waitingChargePaisa = waitingMinutes * waitingRate;
  const finalTotalPaisa = quote.estimatedTotalPaisa + waitingChargePaisa;
  const commissionRateBps = quote.commissionRateBps ?? 1000;
  if (!Number.isSafeInteger(commissionRateBps) || commissionRateBps < 0 || commissionRateBps > 10000) {
    throw new RangeError('Commission rate must be between 0 and 10000 basis points');
  }
  if (!Number.isSafeInteger(finalTotalPaisa)) throw new RangeError('Invoice total exceeds the safe integer range');
  const platformCommissionPaisa = Math.round(finalTotalPaisa * commissionRateBps / 10000);
  const providerNetPaisa = finalTotalPaisa - platformCommissionPaisa;
  const calculated = (quote.baseFarePaisa || 0) + (quote.distanceChargePaisa || 0);
  const lineItems = [
    { code: 'BASE', description: 'Ambulance base fare', quantity: 1, unitAmountPaisa: quote.baseFarePaisa, totalAmountPaisa: quote.baseFarePaisa },
    { code: 'DISTANCE', description: `Distance charge (${quote.billableKilometers} billable km)`, quantity: 1, unitAmountPaisa: quote.distanceChargePaisa, totalAmountPaisa: quote.distanceChargePaisa },
  ];
  if (quote.estimatedTotalPaisa > calculated) {
    const adjustment = quote.estimatedTotalPaisa - calculated;
    lineItems.push({ code: 'MINIMUM_ADJUSTMENT', description: 'Minimum fare adjustment', quantity: 1, unitAmountPaisa: adjustment, totalAmountPaisa: adjustment });
  }
  if (waitingChargePaisa > 0) {
    lineItems.push({ code: 'WAITING', description: `Recorded waiting time (${waitingMinutes} min)`, quantity: waitingMinutes, unitAmountPaisa: waitingRate, totalAmountPaisa: waitingChargePaisa });
  }
  return {
    waitingMinutes,
    waitingChargePaisa,
    subtotalPaisa: quote.estimatedTotalPaisa,
    finalTotalPaisa,
    commissionRateBps,
    platformCommissionPaisa,
    providerNetPaisa,
    lineItems,
  };
}
