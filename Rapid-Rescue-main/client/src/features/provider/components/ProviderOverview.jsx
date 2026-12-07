import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ambulance, ArrowRight, CheckCircle2, ClipboardCheck, Radio, RefreshCw, Users } from 'lucide-react';
import { api } from '../../../services/api';
import { BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader, outlineButton, tableClass, tableWrap } from '../../../components/dashboard/Primitives';

export default function ProviderOverview() {
  const [overview, setOverview] = useState(null);
  const [ambulances, setAmbulances] = useState([]);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [summary, vehicles, responses] = await Promise.all([
        api('/providers/me/overview'),api('/providers/me/ambulances'),api('/providers/me/assignments'),
      ]);
      setOverview(summary); setAmbulances(vehicles); setTrips(responses); setError('');
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const ready = ambulances.filter(v => v.serviceStatus === 'ready').length;
  return <div className="space-y-5">
    <Feedback error={error} onRetry={refresh}/>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard title="Ambulances" value={overview?.vehicles ?? (loading ? '…' : ambulances.length)} icon={Ambulance} hint="Registered vehicles"/>
      <MetricCard title="Drivers" value={overview?.drivers ?? (loading ? '…' : '—')} icon={Users} hint="Team members" accent="gold"/>
      <MetricCard title="Active responses" value={overview?.activeTrips ?? (loading ? '…' : '—')} icon={Radio} hint="Ongoing emergencies"/>
      <MetricCard title="Ready vehicles" value={loading ? '…' : ready} icon={CheckCircle2} hint="Available for dispatch" accent="gold"/>
    </div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
      <Surface>
        <SurfaceHeader icon={Ambulance} title="Fleet readiness" subtitle="Know which ambulances can respond."
          action={<Link className="!inline-flex !items-center !gap-1 !text-sm !font-bold !text-[#087967]" to="/provider?tab=ambulances">Manage <ArrowRight size={16}/></Link>}/>
        {loading ? <p role="status" className="!mb-0 text-sm text-[#71877B]">Loading vehicles…</p>
        : !ambulances.length ? <BlankState icon={Ambulance} title="Your fleet is empty" text="Add your first ambulance to start setting up your response team."
          action={<Link className={outlineButton} to="/provider?tab=ambulances">Add an ambulance <ArrowRight size={16}/></Link>}/>
        : <div className={tableWrap}><table className={tableClass}>
          <thead><tr><th>Ambulance</th><th>Driver</th><th>Readiness</th></tr></thead>
          <tbody>{ambulances.slice(0,8).map(v => <tr key={v._id}><td><b>{v.vehicleCode}</b><span className="block text-xs capitalize text-[#829587]">{v.type}</span></td>
            <td>{v.driver?.name || 'Unassigned'}</td><td><StatePill value={v.serviceStatus}/></td></tr>)}</tbody>
        </table></div>}
      </Surface>
      <div className="space-y-5">
        <Surface>
          <SurfaceHeader icon={Radio} title="Live operations" subtitle="Quick snapshot of your service."/>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F0F9F3] p-4"><b className="text-2xl text-[#17684E]">{loading ? '…' : ready}</b><p className="!mt-1 !mb-0 text-xs text-[#6E8B75]">Ready ambulances</p></div>
            <div className="rounded-xl bg-[#FFF8EA] p-4"><b className="text-2xl text-[#8C6E34]">{loading ? '…' : trips.filter(t => t.status === 'COMPLETED').length}</b><p className="!mt-1 !mb-0 text-xs text-[#88795B]">Completed trips</p></div>
          </div>
          <Link to="/provider?tab=drivers" className="!mt-4 !flex !items-center !justify-between !rounded-xl !border !border-[#DFEBE1] !p-3 !font-bold !text-[#17684E] hover:!bg-[#F8FCF8]">Manage your drivers <ArrowRight size={17}/></Link>
        </Surface>
        <Surface>
          <SurfaceHeader icon={ClipboardCheck} title="Recent responses" subtitle="Latest ambulance assignments."
            action={<Link className="!text-sm !font-bold !text-[#087967]" to="/provider?tab=dispatches">View all</Link>}/>
          {!trips.length ? <p className="!mb-0 text-sm text-[#768B7E]">No responses recorded yet.</p>
          : <div className="space-y-3">{trips.slice(0,4).map(t => <div key={t._id} className="flex items-start justify-between gap-3 border-b border-[#E8EEE8] pb-3 last:border-0 last:pb-0">
            <div className="min-w-0"><b className="block truncate text-sm text-[#26483D]">{t.emergency?.incidentType || 'Emergency request'}</b>
              <p className="!mt-1 !mb-0 text-xs text-[#859688]">{t.driver?.name || 'Driver'} · {t.ambulance?.vehicleCode || 'Vehicle'}</p></div>
            <StatePill value={t.status}/></div>)}</div>}
        </Surface>
      </div>
    </div>
  </div>;
}
