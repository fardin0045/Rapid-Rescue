import { useMemo, useState } from 'react';
import {
  Ambulance, ArrowRight, Banknote, CalendarClock, CheckCircle2,
  Clock3, CreditCard, History, MapPin, ReceiptText, RefreshCw,
} from 'lucide-react';
import TripPaymentDialog from '../components/TripPaymentDialog';
import { formatPaisa } from '../../../components/dashboard/FareEstimate';
import { BlankState, StatePill, Surface } from '../../../components/dashboard/Primitives';

const filters = [
  { value: 'all', title: 'All trips' },
  { value: 'pending', title: 'Payment pending' },
  { value: 'paid', title: 'Paid' },
];

function tripDate(trip) {
  const value = trip.acceptedAt || trip.createdAt;
  if (!value) return 'Date not available';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Date not available' : d.toLocaleString();
}

function PaymentStatus({ trip }) {
  const inv = trip.invoice;
  if (trip.status !== 'COMPLETED') return <span className="text-xs text-[#8A9A8B]">Not invoiced yet</span>;
  if (!inv || inv.invoiceStatus !== 'ISSUED') return <span className="inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">Needs fare review</span>;
  if (inv.paymentStatus === 'PAID') return <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 size={14}/>Paid</span>;
  if (inv.paymentMethod === 'SSLCOMMERZ' && inv.paymentStatus === 'PENDING') return <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800"><CreditCard size={14}/>Online pending</span>;
  return <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF5E5] px-3 py-1.5 text-xs font-bold text-[#966D2E]"><Clock3 size={14}/>Awaiting payment</span>;
}

export default function DriverHistory({ assignments = [], onRefresh }) {
  const [paymentTrip, setPaymentTrip] = useState(null);
  const [filter, setFilter] = useState('all');
  const completed = assignments.filter(trip => trip.status === 'COMPLETED');
  const paid = completed.filter(trip => trip.invoice?.paymentStatus === 'PAID').length;
  const pending = completed.filter(trip => trip.invoice?.paymentStatus !== 'PAID').length;
  const filtered = useMemo(() => assignments.filter(trip => {
    if (filter === 'paid') return trip.status === 'COMPLETED' && trip.invoice?.paymentStatus === 'PAID';
    if (filter === 'pending') return trip.status === 'COMPLETED' && trip.invoice?.paymentStatus !== 'PAID';
    return true;
  }), [assignments, filter]);
  const canReview = trip => trip.status === 'COMPLETED' && trip.invoice?.invoiceStatus === 'ISSUED'
    && trip.invoice.paymentStatus !== 'PAID'
    && !(trip.invoice.paymentStatus === 'PENDING' && trip.invoice.paymentMethod === 'SSLCOMMERZ');

  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3">
      {[
        { label: 'Completed responses', value: completed.length, icon: Ambulance, tone: 'green' },
        { label: 'Payments received', value: paid, icon: CheckCircle2, tone: 'green' },
        { label: 'Awaiting payment / review', value: pending, icon: Clock3, tone: 'gold' },
      ].map(card => {
        const Icon = card.icon;
        return <Surface key={card.label} className="!p-4 sm:!p-5">
          <div className="flex items-center justify-between gap-3"><p className="!mb-0 !text-sm !font-semibold !text-[#718477]">{card.label}</p>
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${card.tone === 'gold' ? 'bg-[#FFF2D9] text-[#A77B2E]' : 'bg-[#E2F3E8] text-[#0B7559]'}`}><Icon size={19}/></span></div>
          <strong className="mt-1 block text-3xl font-extrabold text-[#163D30]">{card.value}</strong>
        </Surface>;
      })}
    </div>

    <Surface className="!p-4 sm:!p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-[#E8F6ED] text-[#0A775C]"><History size={21}/></span>
          <div><h2 className="!mb-1 !text-xl !font-extrabold !text-[#173D30]">Response history</h2>
            <p className="!mb-0 !text-sm !text-[#718678]">View completed journeys, final fares and payment status.</p></div></div>
        <button type="button" onClick={onRefresh} className="!flex !min-h-10 !items-center !gap-2 !rounded-xl !border !border-[#DAE5DE] !bg-white !px-4 !text-sm !font-bold !text-[#366451]"><RefreshCw size={16}/>Refresh</button>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Filter trips by payment status">
        {filters.map(item => <button type="button" key={item.value} onClick={() => setFilter(item.value)} aria-pressed={filter === item.value}
          className={`!min-h-10 !rounded-xl !px-4 !py-2 !text-sm !font-bold ${filter === item.value ? '!border-[#0A775C] !bg-[#0A775C] !text-white' : '!border-[#DFE8E2] !bg-[#F7FAF8] !text-[#567164] hover:!bg-[#ECF6EF]'}`}>{item.title}</button>)}
      </div>

      {!filtered.length ? <BlankState icon={CalendarClock} title={assignments.length ? 'No trips match this filter' : 'No trips yet'}
        text={assignments.length ? 'Select another filter to view your trips.' : 'Accepted ambulance requests will appear here.'}/>
      : <div className="space-y-3">
        {filtered.map(trip => {
          const inv = trip.invoice;
          const amount = inv?.finalTotalPaisa != null ? formatPaisa(inv.finalTotalPaisa)
            : trip.fareQuote?.estimatedTotalPaisa != null ? `${formatPaisa(trip.fareQuote.estimatedTotalPaisa)} est.` : 'Not available';
          return <article key={trip._id} className="rounded-2xl border border-[#E0EAE2] bg-white p-4 transition-colors hover:border-[#BFDAC8] hover:bg-[#FCFEFC] sm:p-5">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,.9fr)_auto] xl:items-center">
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center gap-2"><b className="text-[15px] font-extrabold text-[#193F32]">{trip.emergency?.incidentType || 'Emergency response'}</b><StatePill value={trip.status}/></div>
                <div className="space-y-1.5 text-xs text-[#6E8276]">
                  <p className="!mb-0 flex items-center gap-2"><CalendarClock size={14} className="shrink-0 text-[#779582]"/>{tripDate(trip)}</p>
                  <p className="!mb-0 flex items-center gap-2"><MapPin size={14} className="shrink-0 text-[#779582]"/><span className="truncate">{trip.hospital?.name || trip.emergency?.district || 'Destination not selected'}</span></p>
                  <p className="!mb-0 flex items-center gap-2"><Ambulance size={14} className="shrink-0 text-[#779582]"/>Ambulance {trip.ambulance?.vehicleCode || '—'}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F4F9F5] p-3 xl:block">
                <div><p className="!mb-1 text-[11px] font-extrabold uppercase tracking-wide text-[#728A7A]">{inv ? 'Final fare' : 'Estimated fare'}</p><strong className="block text-xl font-extrabold text-[#145F45]">{amount}</strong></div>
                <div className="xl:mt-2"><PaymentStatus trip={trip}/></div>
              </div>
              <div className="xl:text-right">
                {canReview(trip) ? <button type="button" onClick={() => setPaymentTrip(trip)}
                  className="!flex !min-h-11 !w-full !items-center !justify-center !gap-2 !rounded-xl !border-0 !bg-[#0A7159] !px-4 !py-2.5 !text-sm !font-bold !text-white hover:!bg-[#075440] xl:!w-auto"><Banknote size={17}/>Review payment <ArrowRight size={16}/></button>
                : inv?.paymentStatus === 'PAID' ? <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0A7957]"><CheckCircle2 size={16}/>Payment complete</span>
                : <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#88988C]"><ReceiptText size={16}/>{inv?.invoiceStatus === 'ISSUED' ? 'Waiting for confirmation' : 'No action yet'}</span>}
              </div>
            </div>
          </article>;
        })}
      </div>}
    </Surface>

    {paymentTrip && <TripPaymentDialog trip={paymentTrip} initialStage="payment"
      onClose={() => setPaymentTrip(null)} onUpdated={onRefresh}/>}
  </div>;
}
