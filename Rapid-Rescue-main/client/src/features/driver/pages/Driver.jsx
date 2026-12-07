import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ambulance, Clock3, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { api } from '../../../services/api';
import WorkspaceShell from '../../../components/layout/WorkspaceShell';
import { Feedback, StatePill, Surface, WorkTitle, outlineButton, primaryButton } from '../../../components/dashboard/Primitives';
import useDriverGps from '../hooks/useDriverGps';
import DriverConsole from './DriverConsole';
import DriverHistory from './DriverHistory';
import DriverProfile from './DriverProfile';
import DriverSalary from './DriverSalary';

const titles = {
  console: ['My response dashboard', 'Manage availability, incoming emergencies, and the journey.'],
  history: ['My trips', 'Review your emergency responses and completed journeys.'],
  salary: ['My salary', 'Review monthly salary and confirm payments received.'],
  profile: ['My driver profile', 'Your assigned vehicle, approval, and location information.'],
};

export default function DriverPage({ user, onLogout }) {
  const [params] = useSearchParams();
  const tab = ['console', 'history', 'profile', 'salary'].includes(params.get('tab')) ? params.get('tab') : 'console';
  const [driver, setDriver] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const gps = useDriverGps(Boolean(user?.id));
  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [profile, history, incoming] = await Promise.all([
        api('/drivers/me'), api('/drivers/me/assignments'), api('/drivers/me/offers'),
      ]);
      setDriver(profile); setAssignments(history); setOffers(incoming); setError('');
    } catch (err) { setError(err.message); }
    finally { if (!silent) setLoading(false); }
  }, []);
  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => { if (!document.hidden) refresh(true); }, 8000);
    const onDispatch = () => refresh(true);
    window.addEventListener('rr:dispatch', onDispatch);
    return () => { window.clearInterval(timer); window.removeEventListener('rr:dispatch', onDispatch); };
  }, [refresh]);

  async function changeAvailability() {
    if (!driver || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const next = driver.availability === 'available' ? 'offline' : 'available';
      const updated = await api('/drivers/me/availability', { method: 'PATCH', body: { availability: next } });
      setDriver(updated);
      setMessage(next === 'available' ? 'You are online and can receive requests.' : 'You are now offline.');
      await refresh(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function offerDecision(id, decision) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await api(`/drivers/me/offers/${id}/${decision}`, { method: 'POST' });
      setMessage(decision === 'accept' ? 'Request accepted. Check the journey map below.' : 'Request declined.');
      await refresh(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function advance(id, status) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await api(`/drivers/me/assignments/${id}/status`, { method: 'PATCH', body: { status } });
      setMessage(status === 'COMPLETED' ? 'Trip completed. Review the final invoice before recording payment.' : 'Trip status updated.');
      await refresh(true);
      return result;
    } catch (err) { setError(err.message); return { ok: false, error: err.message }; } finally { setBusy(false); }
  }
  const activeTrip = assignments.find(item => item.active);
  const online = driver?.availability === 'available';
  const canGoOnline = Boolean(driver?.readiness?.approved && driver?.readiness?.ambulanceReady &&
    driver?.readiness?.freshGps && driver?.readiness?.noActiveTrip);
  const gpsRecorded = driver?.location?.recordedAt && !Number.isNaN(new Date(driver.location.recordedAt).getTime())
    ? new Date(driver.location.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  return <WorkspaceShell role="driver" user={user} activeTab={tab} onLogout={onLogout}>
    <WorkTitle eyebrow={tab === 'console' ? 'DRIVER WORKSPACE' : 'DRIVER ACCOUNT'} title={titles[tab][0]}
      subtitle={titles[tab][1]}
      action={<div className="flex max-w-full flex-wrap items-center gap-2 rounded-2xl border border-[#DCE9E0] bg-white p-2 shadow-sm">
        {driver && tab === 'console' && <>
          <div className="flex min-w-0 items-center gap-2 rounded-xl bg-[#EAF7EF] px-3 py-2 text-[#116B55]" title={driver.provider?.name || 'Provider'}>
            <Ambulance size={18} className="shrink-0"/>
            <div className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-wide text-[#708B79]">Ambulance</span>
              <strong className="block truncate text-sm">{driver.ambulance?.vehicleCode || 'Unassigned'}</strong></div>
          </div>
          <div className="min-w-0 px-1"><StatePill value={activeTrip ? activeTrip.status : driver.availability}/>
            {gpsRecorded && <p className="!mb-0 !mt-1 flex items-center gap-1 !text-[10px] !text-[#718679]"><Clock3 size={12}/>GPS {gpsRecorded}</p>}</div>
          <button type="button" className={`${online ? outlineButton : primaryButton} !min-h-10 !px-3 !text-xs`}
            disabled={busy || driver.availability === 'busy' || (!online && !canGoOnline)} onClick={changeAvailability}>
            {online ? <WifiOff size={15}/> : <Wifi size={15}/>}
            {busy ? 'Updating…' : driver.availability === 'busy' ? 'Trip in progress' : online ? 'Go offline' : 'Go online'}
          </button>
        </>}
        {driver && tab !== 'console' && <StatePill value={activeTrip ? activeTrip.status : driver.availability}/>}
        <button type="button" onClick={() => refresh()} disabled={loading} className={`${outlineButton} !min-h-10 !px-3 !text-xs`}><RefreshCw size={15}/>Refresh</button>
      </div>}/>
    <div className="mb-5"><Feedback error={error} success={message} onRetry={() => refresh()}/></div>
    {loading && !driver ? <Surface><p className="!mb-0 text-sm text-[#73867A]" role="status">Loading your driver information…</p></Surface>
    : driver && <>
      {tab === 'console' && <DriverConsole driver={driver} gps={gps} busy={busy}
        activeTrip={activeTrip} offers={offers} onToggle={changeAvailability}
        onRespond={offerDecision} onAdvance={advance}
        recentCompletedTrip={assignments.find(item => item.status === 'COMPLETED')}
        onPaymentUpdated={() => refresh(true)}
        onHospitalSaved={() => { refresh(true); window.dispatchEvent(new Event('rr:route-change')); }}/>} 
      {tab === 'history' && <DriverHistory assignments={assignments} onRefresh={() => refresh(true)}/>} 
      {tab === 'profile' && <DriverProfile driver={driver} user={user} gps={gps}/>}
      {tab === 'salary' && <DriverSalary/>} 
    </>}
  </WorkspaceShell>;
}
