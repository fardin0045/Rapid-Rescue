/**
 * RapidRescue displays prices in taka (৳).
 * Existing API amounts are stored as integer paisa (1 taka = 100 paisa) to
 * prevent floating-point errors in fares, payments and the provider ledger.
 * Do not rename the `*Paisa` API fields or divide them twice.
 */
export function formatTaka(amountInPaisa, currency = 'BDT') {
  if (amountInPaisa === null || amountInPaisa === undefined || amountInPaisa === '') {
    return '—';
  }
  const minorUnits = Number(amountInPaisa);
  if (!Number.isFinite(minorUnits)) return '—';

  const taka = minorUnits / 100;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: Number.isInteger(taka) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(taka);

  return currency === 'BDT' ? `৳${formatted}` : `${formatted} ${currency}`;
}

/** Old imports remain valid; the displayed currency is always taka. */
export const formatPaisa = formatTaka;
