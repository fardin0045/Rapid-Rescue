import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Download, Radio, RefreshCw, Truck } from 'lucide-react';
import { api } from '../../../services/api';
import FareEstimate, { formatPaisa } from '../../../components/dashboard/FareEstimate';
import {
  BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader,
  outlineButton, tableClass, tableWrap,
} from '../../../components/dashboard/Primitives';

export default function ProviderTrips() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    try { setTrips(await api('/providers/me/assignments')); setError(''); }
    catch (err) { setError(err.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  function exportCsv() {
    const rows = [['Incident','Driver','Ambulance','Status','Final / estimated fare','Provider share','Payment','Accepted'],
      ...trips.map(t => [t.emergency?.incidentType || 'Emergency', t.driver?.name || '',
        t.ambulance?.vehicleCode || '', t.status,
        t.invoice?.finalTotalPaisa != null ? formatPaisa(t.invoice.finalTotalPaisa) : t.fareQuote ? formatPaisa(t.fareQuote.estimatedTotalPaisa) : '',
        t.invoice?.providerNetPaisa != null ? formatPaisa(t.invoice.providerNetPaisa) : t.fareQuote ? formatPaisa(t.fareQuote.estimatedProviderNetPaisa) : '', t.invoice?.paymentStatus || '', t.acceptedAt || ''])];
    const cell = value => `"${String(value ?? '').replace(/^[=+@-]/,"'").replaceAll('"','""')}"`;
    const csv = rows.map(row => row.map(cell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'rapidrescue-responses.csv'; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const completed = trips.filter(t => t.status === 'COMPLETED').length;
  const active = trips.filter(t => !['COMPLETED','CANCELLED','UNFULFILLED'].includes(t.status)).length;
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <MetricCard title="Total responses" value={loading ? '…' : trips.length} icon={Truck}/>
      <MetricCard title="Completed" value={loading ? '…' : completed} icon={CheckCircle2} accent="gold"/>
      <div className="col-span-2 sm:col-span-1"><MetricCard title="In progress" value={loading ? '…' : active} icon={Radio}/></div>
    </div>
    <Feedback error={error} onRetry={reload}/>
    <Surface>
      <SurfaceHeader icon={ClipboardList} title="Fleet response records" subtitle="Accepted trips, final invoices, payment status and provider earnings."
        action={<div className="flex flex-wrap gap-2"><button type="button" className={outlineButton} disabled={loading || !trips.length} onClick={exportCsv}><Download size={16}/>Export CSV</button>
          <button type="button" className={outlineButton} disabled={loading} onClick={reload}><RefreshCw size={16}/>Refresh</button></div>}/>
      {loading ? <p role="status" className="!mb-0 text-sm text-[#76897D]">Loading responses…</p>
      : !trips.length ? <BlankState icon={ClipboardList} title="No responses recorded yet" text="When your ambulance drivers respond to requests, you'll see their trips here."/>
      : <><div className="space-y-3 sm:hidden">{trips.map(t => <div key={t._id} className="rounded-xl border border-[#E2EAE3] p-4">
          <div className="flex items-start justify-between gap-2"><b className="text-sm text-[#2B4F40]">{t.emergency?.incidentType || 'Emergency'}</b><StatePill value={t.status}/></div>
          <p className="!my-2 text-xs text-[#7D9183]">{t.emergency?.district || 'Location shared'} · {t.ambulance?.vehicleCode || 'Ambulance'}</p>
          <p className="!mb-0 text-xs text-[#657E6E]">Driver: {t.driver?.name || '—'}</p>
          {t.invoice?.finalTotalPaisa != null ? <div className="mt-3 rounded-xl bg-[#F1F8F2] p-3 text-sm"><b className="text-[#155B46]">Final fare: {formatPaisa(t.invoice.finalTotalPaisa)}</b><p className="!mb-0 !mt-1 text-xs text-[#6F8477]">Provider share: {formatPaisa(t.invoice.providerNetPaisa)} · <span className="capitalize">{t.invoice.paymentStatus?.toLowerCase()}</span></p></div> : t.fareQuote && <div className="mt-3"><FareEstimate quote={t.fareQuote} providerView compact title="Estimated fare & provider share"/></div>}
        </div>)}</div>
        <div className={`${tableWrap} hidden sm:block`}><table className={tableClass}>
          <thead><tr><th>Request</th><th>Driver</th><th>Ambulance</th><th>Progress</th><th>Final / estimated fare</th><th>Provider share</th><th>Payment</th><th>Accepted</th></tr></thead>
          <tbody>{trips.map(t => <tr key={t._id}><td><b>{t.emergency?.incidentType || 'Emergency'}</b><span className="block text-xs text-[#809388]">{t.emergency?.district || 'Location shared'}</span></td>
            <td>{t.driver?.name || '—'}</td><td>{t.ambulance?.vehicleCode || '—'}</td><td><StatePill value={t.status}/></td>
            <td>{t.invoice?.finalTotalPaisa != null ? formatPaisa(t.invoice.finalTotalPaisa) : t.fareQuote ? `${formatPaisa(t.fareQuote.estimatedTotalPaisa)} (est.)` : '—'}</td>
            <td>{t.invoice?.providerNetPaisa != null ? formatPaisa(t.invoice.providerNetPaisa) : t.fareQuote ? formatPaisa(t.fareQuote.estimatedProviderNetPaisa) : '—'}</td>
            <td>{t.invoice ? <StatePill value={t.invoice.paymentStatus}/> : '—'}</td>
            <td>{t.acceptedAt ? new Date(t.acceptedAt).toLocaleString() : '—'}</td></tr>)}</tbody>
        </table></div></>}
    </Surface>
  </div>;
}
