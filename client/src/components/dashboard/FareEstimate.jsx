import { Info, Wallet } from 'lucide-react';

export function formatPaisa(value, currency = 'BDT') {
  if (!Number.isFinite(Number(value))) return '—';
  const amount = Number(value) / 100;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return currency === 'BDT' ? `৳${formatted}` : `${formatted} ${currency}`;
}

export default function FareEstimate({
  quote,
  range,
  providerView = false,
  compact = false,
  showBreakdown = false,
  title = 'Estimated trip fare',
  emptyText = 'Fare estimate will appear when pricing information is available.',
}) {
  const hasQuote = Number.isFinite(Number(quote?.estimatedTotalPaisa));
  const hasRange = !hasQuote && Number.isFinite(Number(range?.minPaisa)) &&
    Number.isFinite(Number(range?.maxPaisa));

  const cardClass = compact
    ? 'rounded-xl border border-[#D5E8DA] bg-[#F3FAF5] p-3.5'
    : 'rounded-2xl border border-[#CFE5D5] bg-gradient-to-br from-[#F3FAF5] to-white p-4 sm:p-5';

  if (!hasQuote && !hasRange) {
    return <div className="rounded-xl border border-dashed border-[#DCE8DF] bg-[#FAFCFA] p-3 text-xs leading-relaxed text-[#748579]">
      <span className="flex items-center gap-2 font-semibold text-[#526B5B]"><Info size={15}/> Fare estimate</span>
      <p className="!mb-0 !mt-1">{emptyText}</p>
    </div>;
  }

  const currency = quote?.currency || range?.currency || 'BDT';
  const amount = hasQuote
    ? formatPaisa(quote.estimatedTotalPaisa, currency)
    : Number(range.minPaisa) === Number(range.maxPaisa)
      ? formatPaisa(range.minPaisa, currency)
      : `${formatPaisa(range.minPaisa, currency)} – ${formatPaisa(range.maxPaisa, currency)}`;

  return <section className={cardClass} aria-label={title}>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="!mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#678071]">
          <Wallet size={15}/> {title}
        </p>
        <p className={`${compact ? 'text-2xl' : 'text-3xl'} !mb-0 font-extrabold tracking-tight text-[#155B46]`}>
          {amount}
        </p>
        <p className="!mb-0 !mt-1 text-[11px] text-[#75897B]">
          {hasQuote
            ? `For ${quote.destinationName || 'the estimated destination'}`
            : `${range.quoteCount || 1} available ambulance estimate${range.quoteCount === 1 ? '' : 's'}`}
        </p>
      </div>
      <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#28765C] ring-1 ring-[#D7E9DC]">
        Estimate
      </span>
    </div>

    {hasQuote && showBreakdown && <div className="mt-3 space-y-2 border-t border-[#DCEADF] pt-3 text-xs">
      <div className="flex justify-between gap-3 text-[#62786A]"><span>Base fare</span><b>{formatPaisa(quote.baseFarePaisa, currency)}</b></div>
      <div className="flex justify-between gap-3 text-[#62786A]"><span>Estimated distance charge</span><b>{formatPaisa(quote.distanceChargePaisa, currency)}</b></div>
      {quote.minimumFareApplied && <p className="!mb-0 text-[#8A6C35]">Minimum fare applied.</p>}
      {providerView && <>
        <div className="flex justify-between gap-3 text-[#62786A]"><span>Platform commission ({(quote.commissionRateBps || 0) / 100}%)</span><b>{formatPaisa(quote.estimatedCommissionPaisa, currency)}</b></div>
        <div className="flex justify-between gap-3 border-t border-[#DCEADF] pt-2 font-bold text-[#155B46]"><span>Estimated provider share</span><b>{formatPaisa(quote.estimatedProviderNetPaisa, currency)}</b></div>
      </>}
    </div>}

    {hasQuote && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#74877A]">
      {Number.isFinite(Number(quote.distanceMeters)) && <span>{(Number(quote.distanceMeters) / 1000).toFixed(1)} km route estimate</span>}
      {quote.distanceSource === 'straight_line' && <span className="font-semibold text-[#9A7335]">Approximate distance</span>}
      {quote.distanceSource === 'road_route' && <span className="font-semibold text-[#28765C]">Road-route estimate</span>}
    </div>}
    <p className="!mb-0 !mt-2 text-[11px] leading-relaxed text-[#788B7E]">
      {quote?.quoteNote || 'Final fare is confirmed after the completed trip is reviewed. This estimate is not a payment request.'}
    </p>
  </section>;
}
