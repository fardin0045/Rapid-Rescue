import { useCallback, useEffect, useState } from 'react';
import { Ambulance, CheckCircle2, Plus, RefreshCw, Search, Wrench } from 'lucide-react';
import { api } from '../../../services/api';
import {
  BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader,
  fieldClass, outlineButton, primaryButton, tableClass, tableWrap,
} from '../../../components/dashboard/Primitives';

export default function AmbulanceManager() {
  const [vehicles, setVehicles] = useState([]);
  const [filter, setFilter] = useState('');
  const [vehicleCode, setVehicleCode] = useState('');
  const [type, setType] = useState('basic');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    try { setVehicles(await api('/providers/me/ambulances')); setError(''); }
    catch (err) { setError(err.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  const shown = vehicles.filter(v => `${v.vehicleCode} ${v.type} ${v.serviceStatus}`.toLowerCase().includes(filter.toLowerCase()));
  const ready = vehicles.filter(v => v.serviceStatus === 'ready').length;
  const maintenance = vehicles.filter(v => v.serviceStatus === 'maintenance').length;

  async function register(event) {
    event.preventDefault(); if (saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const created = await api('/providers/me/ambulances', { method: 'POST', body: { vehicleCode: vehicleCode.trim(), type } });
      setVehicles(p => [created,...p]); setVehicleCode(''); setType('basic'); setMessage('Ambulance added. It starts Inactive.');
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  async function changeStatus(vehicle, next) {
    if (vehicle.serviceStatus === next || saving) return;
    if (next === 'inactive' && !window.confirm(`Set ${vehicle.vehicleCode} to Inactive?`)) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const updated = await api(`/providers/me/ambulances/${vehicle._id}/status`, { method: 'PATCH', body: { serviceStatus: next } });
      setVehicles(p => p.map(v => v._id === vehicle._id ? {...v,serviceStatus:updated.serviceStatus} : v));
      setMessage(`${vehicle.vehicleCode} is now ${updated.serviceStatus}.`);
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <MetricCard title="All ambulances" value={loading ? '…' : vehicles.length} icon={Ambulance}/>
      <MetricCard title="Ready for service" value={loading ? '…' : ready} icon={CheckCircle2} accent="gold"/>
      <div className="col-span-2 lg:col-span-1"><MetricCard title="In maintenance" value={loading ? '…' : maintenance} icon={Wrench}/></div>
    </div>
    <Feedback error={error} success={message} onRetry={reload}/>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,.78fr)]">
      <Surface className="min-w-0">
        <SurfaceHeader icon={Ambulance} title="Your ambulances" subtitle="View vehicles and change their readiness." action={<button type="button" disabled={loading} className={outlineButton} onClick={reload}><RefreshCw size={15}/>Refresh</button>}/>
        <label className="mb-4 flex items-center gap-2 rounded-xl border border-[#DFEAE1] bg-[#F9FCF9] px-3 text-[#6B8775]">
          <Search size={18} className="shrink-0"/><input aria-label="Search ambulances" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Search ambulance code or status"
            className="!min-h-11 !w-full !border-0 !bg-transparent !py-2.5 !text-sm !shadow-none focus:!outline-none"/>
        </label>
        {loading ? <p role="status" className="!mb-0 text-sm text-[#7B8C81]">Loading vehicles…</p>
        : !shown.length ? <BlankState icon={Ambulance} title={filter ? 'No matching ambulances' : 'No ambulances yet'} text={filter ? 'Try another search.' : 'Add your first ambulance using the form.'}/>
        : <>
          <div className="space-y-3 md:hidden">{shown.map(v => <div key={v._id} className="rounded-xl border border-[#E2EAE3] p-4">
            <div className="flex items-start justify-between gap-3"><div><p className="!mb-1 font-extrabold text-[#214B3D]">{v.vehicleCode}</p>
              <p className="!mb-0 text-xs capitalize text-[#788B7E]">{v.type} ambulance · {v.driver?.name || 'No driver assigned'}</p></div><StatePill value={v.serviceStatus}/></div>
            <label className="mt-3 block text-xs font-semibold text-[#587669]">Change readiness
              <select className={`${fieldClass} !mt-2`} value={v.serviceStatus} disabled={saving} onChange={e => changeStatus(v,e.target.value)}>
                <option value="ready">Ready</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive</option>
              </select></label>
          </div>)}</div>
          <div className={`${tableWrap} hidden md:block`}><table className={tableClass}>
            <thead><tr><th>Vehicle</th><th>Status</th><th>Assigned driver</th><th>Update readiness</th></tr></thead>
            <tbody>{shown.map(v => <tr key={v._id}><td><b>{v.vehicleCode}</b><span className="block text-xs capitalize text-[#809388]">{v.type} ambulance</span></td>
              <td><StatePill value={v.serviceStatus}/></td><td>{v.driver?.name || 'Unassigned'}</td>
              <td><select value={v.serviceStatus} disabled={saving} aria-label={`Change ${v.vehicleCode} readiness`} onChange={e => changeStatus(v,e.target.value)}
                className="!min-h-10 !rounded-lg !border !border-[#DDE8E0] !bg-white !px-2 !text-xs !font-semibold !text-[#275545]">
                <option value="ready">Ready</option><option value="maintenance">Maintenance</option><option value="inactive">Inactive</option>
              </select></td></tr>)}</tbody></table></div>
        </>}
      </Surface>
      <Surface className="xl:sticky xl:top-4">
        <SurfaceHeader icon={Plus} title="Add ambulance" subtitle="Register a vehicle with your service." color="#A4803E"/>
        <form className="space-y-4" onSubmit={register}>
          <label className="block text-sm font-bold text-[#456456]">Vehicle code
            <input required minLength={3} maxLength={30} pattern="[a-zA-Z0-9-]+" value={vehicleCode} onChange={e => setVehicleCode(e.target.value)} placeholder="DHA-AMB-101" className={`${fieldClass} !mt-2`}/>
          </label>
          <label className="block text-sm font-bold text-[#456456]">Ambulance type
            <select value={type} onChange={e => setType(e.target.value)} className={`${fieldClass} !mt-2`}>
              <option value="basic">Basic ambulance</option><option value="advanced">Advanced ambulance</option>
            </select>
          </label>
          <div className="rounded-xl bg-[#F7F7EE] p-3 text-xs leading-relaxed text-[#7B775B]">New vehicles start Inactive. Mark them Ready only after checking their condition and equipment.</div>
          <button className={`${primaryButton} !w-full`} disabled={saving} type="submit"><Plus size={17}/>{saving ? 'Adding…' : 'Add ambulance'}</button>
        </form>
      </Surface>
    </div>
  </div>;
}
