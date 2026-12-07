/** Format an amount already denominated in Bangladeshi Taka. */
export function formatTaka(amountTaka, currency = 'BDT') {
  if (amountTaka === null || amountTaka === undefined || amountTaka === '') return '—';
  const amount = Number(amountTaka);
  if (!Number.isFinite(amount)) return '—';
  const normalized = Math.round(amount * 100) / 100;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: Number.isInteger(normalized) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(normalized);
  return currency === 'BDT' ? `৳${formatted}` : `${formatted} ${currency}`;
}
