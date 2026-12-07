/**
 * Every persisted and API-facing monetary value is expressed in BDT Taka.
 * Perform arithmetic in temporary integer hundredths to prevent floating-point
 * drift. These helpers round only at financial settlement boundaries.
 */
export function takaToUnits(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    throw new TypeError('Taka must be a finite, non-negative number');
  }
  const scaled = amount * 100;
  const units = Math.round(scaled);
  if (!Number.isSafeInteger(units) || Math.abs(scaled - units) > 1e-6) {
    throw new RangeError('Taka amounts must have at most two decimal places and be within the safe range');
  }
  return units;
}

export function unitsToTaka(units) {
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new RangeError('Invalid monetary integer units');
  }
  return units / 100;
}

export function isValidTaka(amount) {
  try { takaToUnits(amount); return true; }
  catch { return false; }
}

export function calculateCommissionTaka(grossTaka, commissionRateBps) {
  if (!Number.isSafeInteger(commissionRateBps) || commissionRateBps < 0 || commissionRateBps > 10_000) {
    throw new RangeError('Commission rate must be between 0 and 10000 basis points');
  }
  const commissionUnits = Math.round(takaToUnits(grossTaka) * commissionRateBps / 10_000);
  return unitsToTaka(commissionUnits);
}
