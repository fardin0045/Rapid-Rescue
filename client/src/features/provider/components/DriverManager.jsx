import { useCallback, useEffect, useState } from 'react';
import { CarFront, CheckCircle2, Plus, RefreshCw, Search, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { api } from '../../../services/api';
import {
  BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader,
  fieldClass, outlineButton, primaryButton, tableClass, tableWrap,
} from '../../../components/dashboard/Primitives';

const EMPTY = { monthlySalaryTaka: '', name: '', email: '', temporaryPassword: '', phone: '', licenseNumber: '', district: '', ambulanceId: '' };
export default function DriverManager() {
  const [form, setForm] = useState(EMPTY);
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [reassign, setReassign] = useState({});
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [nextDrivers, nextVehicles] = await Promise.all([api('/providers/me/drivers'), api('/providers/me/ambulances')]);
      setDrivers(nextDrivers); setVehicles(nextVehicles); setError('');
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  const assigned = new Set(drivers.map(driver => driver.ambulance?._id).filter(Boolean));
  const unassigned = vehicles.filter(v => !assigned.has(v._id));
  const shown = drivers.filter(d => `${d.name} ${d.email} ${d.ambulance?.vehicleCode || ''} ${d.approval} ${d.district}`.toLowerCase().includes(filter.toLowerCase()));
  const update = (key,value) => setForm(old => ({...old,[key]:value}));
  async function register(event) {
    event.preventDefault(); if (saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const created = await api('/providers/me/drivers', { method: 'POST', body: {...form, monthlySalaryTaka: Number(form.monthlySalaryTaka || 0)} });
      setDrivers(p => [created,...p]); setForm(EMPTY);
      setMessage('Driver registered. Approval is required before they can respond.');
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  async function assign(driver) {
    const ambulanceId = reassign[driver._id];
    if (!ambulanceId || ambulanceId === driver.ambulance?._id || saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const result = await api(`/providers/me/drivers/${driver._id}/ambulance`, { method: 'PATCH', body: { ambulanceId } });
      setDrivers(p => p.map(d => d._id === driver._id ? result : d));
      setReassign(p => ({...p,[driver._id]:''})); setMessage('Ambulance assignment updated.');
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  function assignmentControls(driver) {
    const choices = vehicles.filter(v => v._id === driver.ambulance?._id || !assigned.has(v._id));
    return <div className="flex min-w-[180px] items-center gap-2">
      <select className="!min-h-10 !w-full !min-w-0 !rounded-lg !border !border-[#DDE8E0] !bg-white !px-2 !text-xs !text-[#315947]"
        value={reassign[driver._id] ?? driver.ambulance?._id ?? ''} aria-label={`Assign ambulance to ${driver.name}`}
        disabled={saving || driver.availability !== 'offline' || !!driver.activeAssignmentId}
        onChange={e => setReassign(p => ({...p,[driver._id]:e.target.value}))}>
        <option value="">Select vehicle</option>{choices.map(v => <option key={v._id} value={v._id}>{v.vehicleCode}</option>)}
      </select>
      <button type="button" className="!min-h-10 !rounded-lg !border !border-[#D6E5DB] !bg-[#EDF7F0] !px-3 !text-xs !font-bold !text-[#086B55]"
        disabled={saving || driver.availability !== 'offline' || !!driver.activeAssignmentId || !reassign[driver._id] || reassign[driver._id] === driver.ambulance?._id}
        onClick={() => assign(driver)}>Save</button>
    </div>;
  }
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <MetricCard title="Total drivers" value={loading ? '…' : drivers.length} icon={Users}/>
      <MetricCard title="Approved drivers" value={loading ? '…' : drivers.filter(d => d.approval === 'approved').length} icon={ShieldCheck} accent="gold"/>
      <div className="col-span-2 lg:col-span-1"><MetricCard title="Currently online" value={loading ? '…' : drivers.filter(d => d.availability === 'available').length} icon={CheckCircle2}/></div>
    </div>
    <Feedback error={error} success={message} onRetry={reload}/>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,.88fr)]">
      <Surface className="min-w-0">
        <SurfaceHeader icon={Users} title="Your drivers" subtitle="Approval and ambulance assignments." action={<button type="button" className={outlineButton} disabled={loading} onClick={reload}><RefreshCw size={15}/>Refresh</button>}/>
        <label className="mb-4 flex items-center gap-2 rounded-xl border border-[#DFEAE1] bg-[#F9FCF9] px-3 text-[#6B8775]">
          <Search size={18} className="shrink-0"/><input aria-label="Search drivers" value={filter} onChange={e => setFilter(e.target.value)} placeholder="Search name, email or vehicle"
            className="!min-h-11 !w-full !border-0 !bg-transparent !py-2.5 !text-sm !shadow-none focus:!outline-none"/>
        </label>
        {loading ? <p role="status" className="!mb-0 text-sm text-[#7B8C81]">Loading drivers…</p>
        : !shown.length ? <BlankState icon={Users} title={filter ? 'No drivers found' : 'No drivers registered'} text={filter ? 'Try another search.' : 'Register your first driver using the form.'}/>
        : <>
          <div className="space-y-3 lg:hidden">{shown.map(d => <div key={d._id} className="rounded-xl border border-[#E2EAE3] p-4">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="!mb-1 truncate font-bold text-[#264A3C]">{d.name}</p><p className="!mb-0 break-all text-xs text-[#76897D]">{d.email}</p></div><StatePill value={d.approval}/></div>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#6C8273]"><span>{d.ambulance?.vehicleCode || 'No vehicle'} · {d.district || 'District unknown'}</span><StatePill value={d.availability}/></div>
            <div className="mt-3 border-t border-[#E5EDE6] pt-3"><span className="mb-2 block text-xs font-semibold text-[#72887A]">Assign vehicle</span>{assignmentControls(d)}</div>
          </div>)}</div>
          <div className={`${tableWrap} hidden lg:block`}><table className={tableClass}>
            <thead><tr><th>Driver</th><th>Approval</th><th>Availability</th><th>Vehicle</th><th>Assignment</th></tr></thead>
            <tbody>{shown.map(d => <tr key={d._id}><td><b>{d.name}</b><span className="block text-xs text-[#819489]">{d.email}</span></td>
              <td><StatePill value={d.approval}/></td><td><StatePill value={d.availability}/></td>
              <td>{d.ambulance?.vehicleCode || 'Unassigned'}</td><td>{assignmentControls(d)}</td></tr>)}</tbody>
          </table></div>
        </>}
      </Surface>
      <Surface className="xl:sticky xl:top-4">
        <SurfaceHeader icon={UserPlus} title="Register driver" subtitle="Add a team member and assign a vehicle." color="#9F7A3F"/>
        <form className="space-y-3" onSubmit={register}>
          {[
            ['Full name','name','text',2,120,'Driver full name'],['Email address','email','email',1,150,'name@example.com'],
            ['Phone number','phone','tel',1,30,'01XXXXXXXXX'],['Driving licence','licenseNumber','text',4,40,'Licence number'],
            ['District','district','text',2,80,'e.g. Dhaka'],
          ].map(([label,key,type,min,max,placeholder]) => <label className="block text-xs font-bold text-[#456456]" key={key}>{label}
            <input className={`${fieldClass} !mt-2`} type={type} value={form[key]} required minLength={min} maxLength={max}
              placeholder={placeholder} onChange={e => update(key,e.target.value)}/>
          </label>)}
          <label className="block text-xs font-bold text-[#456456]">Available ambulance
            <select required className={`${fieldClass} !mt-2`} value={form.ambulanceId} onChange={e => update('ambulanceId',e.target.value)}>
              <option value="">Choose an ambulance</option>{unassigned.map(v => <option key={v._id} value={v._id}>{v.vehicleCode}</option>)}
            </select>
          </label>
          <label className="block text-xs font-bold text-[#456456]">Fixed monthly salary (BDT)
            <input className={`${fieldClass} !mt-2`} type="number" min="0" max="10000000" step="1" required value={form.monthlySalaryTaka} onChange={e => update('monthlySalaryTaka', e.target.value)} placeholder="e.g. 20000"/>
          </label>
          <label className="block text-xs font-bold text-[#456456]">Temporary password
            <input className={`${fieldClass} !mt-2`} type="password" autoComplete="new-password" required minLength={10} maxLength={100}
              value={form.temporaryPassword} onChange={e => update('temporaryPassword',e.target.value)} placeholder="At least 10 characters"/>
          </label>
          <p className="!mb-0 rounded-xl bg-[#FFFAEF] p-3 text-xs leading-relaxed text-[#766644]">The driver must be approved before signing in. Share the temporary password securely and ask them to change it when account settings support that.</p>
          <button type="submit" className={`${primaryButton} !w-full`} disabled={saving || loading || !unassigned.length}><UserPlus size={18}/>{saving ? 'Registering…' : 'Register driver'}</button>
          {!unassigned.length && <p className="!mb-0 text-xs text-amber-800">Add an unassigned ambulance first.</p>}
        </form>
      </Surface>
    </div>
  </div>;
}
