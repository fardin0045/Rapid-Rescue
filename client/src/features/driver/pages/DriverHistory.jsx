import { useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardList, MapPin, Truck, Banknote } from 'lucide-react';
import TripPaymentDialog from '../components/TripPaymentDialog';
import { formatPaisa } from '../../../components/dashboard/FareEstimate';
import { BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader, tableClass, tableWrap, primaryButton } from '../../../components/dashboard/Primitives';

export default function DriverHistory({ assignments = [], onRefresh }) {
  const [paymentTrip, setPaymentTrip] = useState(null);
  const completed = assignments.filter(trip => trip.status === 'COMPLETED').length;
  const ongoing = assignments.filter(trip => trip.active).length;
  const canReview = trip => trip.status === 'COMPLETED' && trip.invoice?.invoiceStatus === 'ISSUED'
    && trip.invoice.paymentStatus !== 'PAID'
    && !(trip.invoice.paymentStatus === 'PENDING' && trip.invoice.paymentMethod === 'SSLCOMMERZ');
  const invoiceAmount = trip => trip.invoice?.finalTotalPaisa != null
    ? formatPaisa(trip.invoice.finalTotalPaisa)
    : trip.fareQuote ? `${formatPaisa(trip.fareQuote.estimatedTotalPaisa)} (estimate)` : 'Unavailable';
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3"><MetricCard title="All trips" value={assignments.length} icon={Truck}/><MetricCard title="Completed" value={completed} icon={CheckCircle2}/><MetricCard title="Active trips" value={ongoing} icon={MapPin} accent="gold"/></div>

    <Surface>
      <SurfaceHeader icon={ClipboardList} title="Your response history" subtitle="Review trip fares and confirm cash only after you have actually received it."/>
      {!assignments.length ? <BlankState icon={CalendarClock} title="No trips yet" text="When you accept and complete requests, your history will appear here."/> : <>
        <div className="space-y-3 sm:hidden">{assignments.map(trip => <div key={trip._id} className="rounded-xl border border-[#E2EBE4] p-4">
          <div className="flex items-start justify-between gap-2"><b className="text-sm text-[#1F483D]">{trip.emergency?.incidentType || 'Emergency request'}</b><StatePill value={trip.status}/></div>
          <p className="!mb-1 !mt-2 !text-xs !text-[#7B8F82]">{trip.emergency?.district || 'Shared location'} · {trip.ambulance?.vehicleCode || 'Ambulance'}</p>
          <p className="!mb-1 !text-xs !text-[#7B8F82]">{trip.acceptedAt || trip.createdAt ? new Date(trip.acceptedAt || trip.createdAt).toLocaleString() : '—'}</p>
          <p className="!mb-1 !text-sm !font-bold !text-[#17684E]">{trip.invoice ? 'Final fare: ' : 'Estimated fare: '}{invoiceAmount(trip)}</p>
          {trip.invoice && <div className="mt-2 flex items-center gap-2"><span className="text-xs text-[#718278]">Payment</span><StatePill value={trip.invoice.paymentStatus}/></div>}
          {canReview(trip) && <button type="button" className={`${primaryButton} mt-3 w-full`} onClick={() => setPaymentTrip(trip)}><Banknote size={16}/>Review / confirm cash</button>}
        </div>)}</div>
        <div className={`${tableWrap} hidden sm:block`}><table className={tableClass}><thead><tr><th>Request</th><th>Accepted</th><th>Ambulance</th><th>Hospital</th><th>Fare</th><th>Payment</th><th>Status</th><th>Cash collection</th></tr></thead>
          <tbody>{assignments.map(trip => <tr key={trip._id}><td><b>{trip.emergency?.incidentType || 'Emergency request'}</b><span className="block text-xs text-[#82958A]">{trip.emergency?.district || 'Location shared'}</span></td><td>{trip.acceptedAt || trip.createdAt ? new Date(trip.acceptedAt || trip.createdAt).toLocaleString() : '—'}</td><td>{trip.ambulance?.vehicleCode || '—'}</td><td>{trip.hospital?.name || 'Not selected'}</td><td>{invoiceAmount(trip)}</td><td>{trip.invoice ? <StatePill value={trip.invoice.paymentStatus}/> : '—'}</td><td><StatePill value={trip.status}/></td><td>{canReview(trip) ? <button type="button" className={primaryButton} onClick={() => setPaymentTrip(trip)}>Review payment</button> : trip.invoice?.paymentStatus === 'PAID' ? 'Paid' : trip.invoice?.paymentStatus === 'PENDING' ? 'Awaiting payment' : '—'}</td></tr>)}</tbody></table></div>
      </>}
    </Surface>
    {paymentTrip && <TripPaymentDialog trip={paymentTrip} initialStage="payment"
      onClose={() => setPaymentTrip(null)} onUpdated={onRefresh}/>}
  </div>;
}
