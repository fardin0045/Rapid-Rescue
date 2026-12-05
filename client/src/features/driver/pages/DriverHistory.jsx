import { useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardList, MapPin, Truck, Banknote, LoaderCircle } from 'lucide-react';
import { api } from '../../../services/api';
import { formatPaisa } from '../../../components/dashboard/FareEstimate';
import { BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader, tableClass, tableWrap, primaryButton } from '../../../components/dashboard/Primitives';

export default function DriverHistory({ assignments = [], onRefresh }) {
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const completed = assignments.filter(trip => trip.status === 'COMPLETED').length;
  const ongoing = assignments.filter(trip => trip.active).length;
  async function confirmCash(paymentId) {
    setBusyId(paymentId); setError(''); setSuccess('');
    try {
      await api(`/payments/${paymentId}/cash-collected`, { method: 'POST' });
      setSuccess('Cash collection confirmed. The invoice is now marked paid.');
      await onRefresh?.();
    } catch (err) { setError(err.message); }
    finally { setBusyId(''); }
  }
  const invoiceAmount = trip => trip.invoice?.finalTotalPaisa != null
    ? formatPaisa(trip.invoice.finalTotalPaisa)
    : trip.fareQuote ? `${formatPaisa(trip.fareQuote.estimatedTotalPaisa)} (estimate)` : 'Unavailable';
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3"><MetricCard title="All trips" value={assignments.length} icon={Truck}/><MetricCard title="Completed" value={completed} icon={CheckCircle2}/><MetricCard title="Active trips" value={ongoing} icon={MapPin} accent="gold"/></div>
    <Feedback error={error} success={success}/>
    <Surface>
      <SurfaceHeader icon={ClipboardList} title="Your response history" subtitle="Review trip fares and confirm cash only after you have actually received it."/>
      {!assignments.length ? <BlankState icon={CalendarClock} title="No trips yet" text="When you accept and complete requests, your history will appear here."/> : <>
        <div className="space-y-3 sm:hidden">{assignments.map(trip => <div key={trip._id} className="rounded-xl border border-[#E2EBE4] p-4">
          <div className="flex items-start justify-between gap-2"><b className="text-sm text-[#1F483D]">{trip.emergency?.incidentType || 'Emergency request'}</b><StatePill value={trip.status}/></div>
          <p className="!mb-1 !mt-2 !text-xs !text-[#7B8F82]">{trip.emergency?.district || 'Shared location'} · {trip.ambulance?.vehicleCode || 'Ambulance'}</p>
          <p className="!mb-1 !text-xs !text-[#7B8F82]">{trip.acceptedAt || trip.createdAt ? new Date(trip.acceptedAt || trip.createdAt).toLocaleString() : '—'}</p>
          <p className="!mb-1 !text-sm !font-bold !text-[#17684E]">{trip.invoice ? 'Final fare: ' : 'Estimated fare: '}{invoiceAmount(trip)}</p>
          {trip.invoice && <div className="mt-2 flex items-center gap-2"><span className="text-xs text-[#718278]">Payment</span><StatePill value={trip.invoice.paymentStatus}/></div>}
          {trip.invoice?.paymentMethod === 'CASH' && trip.invoice.paymentStatus === 'PENDING' && trip.invoice.lastPaymentId && <button className={`${primaryButton} mt-3 w-full`} disabled={busyId === String(trip.invoice.lastPaymentId)} onClick={() => confirmCash(String(trip.invoice.lastPaymentId))}>{busyId === String(trip.invoice.lastPaymentId) ? <LoaderCircle className="animate-spin" size={16}/> : <Banknote size={16}/>}Confirm cash received</button>}
        </div>)}</div>
        <div className={`${tableWrap} hidden sm:block`}><table className={tableClass}><thead><tr><th>Request</th><th>Accepted</th><th>Ambulance</th><th>Hospital</th><th>Fare</th><th>Payment</th><th>Status</th><th>Cash collection</th></tr></thead>
          <tbody>{assignments.map(trip => <tr key={trip._id}><td><b>{trip.emergency?.incidentType || 'Emergency request'}</b><span className="block text-xs text-[#82958A]">{trip.emergency?.district || 'Location shared'}</span></td><td>{trip.acceptedAt || trip.createdAt ? new Date(trip.acceptedAt || trip.createdAt).toLocaleString() : '—'}</td><td>{trip.ambulance?.vehicleCode || '—'}</td><td>{trip.hospital?.name || 'Not selected'}</td><td>{invoiceAmount(trip)}</td><td>{trip.invoice ? <StatePill value={trip.invoice.paymentStatus}/> : '—'}</td><td><StatePill value={trip.status}/></td><td>{trip.invoice?.paymentMethod === 'CASH' && trip.invoice.paymentStatus === 'PENDING' && trip.invoice.lastPaymentId ? <button className={primaryButton} disabled={busyId === String(trip.invoice.lastPaymentId)} onClick={() => confirmCash(String(trip.invoice.lastPaymentId))}>{busyId === String(trip.invoice.lastPaymentId) ? 'Saving…' : 'Confirm cash'}</button> : trip.invoice?.paymentStatus === 'PAID' ? 'Received' : '—'}</td></tr>)}</tbody></table></div>
      </>}
    </Surface>
  </div>;
}
