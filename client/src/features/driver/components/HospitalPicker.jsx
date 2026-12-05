import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, MapPin, RefreshCw } from 'lucide-react';
import { api } from '../../../services/api';
import { Surface, SurfaceHeader, fieldClass, outlineButton, primaryButton } from '../../../components/dashboard/Primitives';
const empty = { name: '', address: '', lat: '', lng: '' };

export default function HospitalPicker({ assignmentId, current, busy, onSaved }) {
  const [hospitals, setHospitals] = useState([]);
  const [mode, setMode] = useState('directory');
  const [editing, setEditing] = useState(!current);
  const [selected, setSelected] = useState('');
  const [manual, setManual] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function load() {
    setLoading(true); setError('');
    try {
      const list = await api(`/drivers/me/assignments/${assignmentId}/hospitals`);
      setHospitals(list);
      setSelected(previous => previous || list[0]?._id || '');
      if (!list.length) setMode('manual');
    } catch (err) { setError(err.message); setMode('manual'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [assignmentId]);
  useEffect(() => { if (current?.name) setEditing(false); }, [current?.name, current?.lat, current?.lng]);
  async function save(event) {
    event.preventDefault(); if (saving || busy) return;
    const body = mode === 'directory' ? { source: 'directory', hospitalId: selected }
      : { source: 'manual', name: manual.name.trim(), address: manual.address.trim(), lat: Number(manual.lat), lng: Number(manual.lng) };
    setSaving(true); setError(''); setSuccess('');
    try {
      await api(`/drivers/me/assignments/${assignmentId}/hospital`, { method: 'PATCH', body });
      setSuccess('Hospital destination saved. Confirm it can receive the patient.'); setEditing(false); onSaved?.();
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }
  const chosen = hospitals.find(h => h._id === selected);
  return <Surface>
    <SurfaceHeader icon={Building2} title="Hospital destination" subtitle={current ? "Destination saved · confirm availability before transport." : "Choose a hospital before starting transport."}
      action={<button type="button" className={outlineButton} onClick={load} disabled={loading} title="Refresh hospital list" aria-label="Refresh hospitals"><RefreshCw size={15}/></button>}/>
    {current && <div className="mb-4 rounded-xl border border-[#CCEAD9] bg-[#EAF8EE] p-3 text-sm text-[#0B6852]">
      <span className="flex items-center gap-2 font-bold"><CheckCircle2 size={17}/>Selected: {current.name}</span>
      {current.address && <p className="!mb-0 !mt-1 !text-xs">{current.address}</p>}
      {current.source === 'reporter_selected' && <p className="!mb-0 !mt-1 !text-xs !font-semibold">Chosen by the Reporter before SOS.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={outlineButton} onClick={() => setEditing(value => !value)}>{editing ? 'Keep selected hospital' : 'Change hospital'}</button>
        {current.phone && <a className="!text-xs !font-bold !underline" href={`tel:${current.phone}`}>Call hospital</a>}
      </div>
    </div>}
    <p className="!mb-4 !text-xs !leading-relaxed !text-[#6F8076]">Hospital information may be outdated. Call the hospital to confirm emergency care and availability.</p>
    {(!current || editing) && <form onSubmit={save} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F3F8F3] p-1.5" role="group" aria-label="Choose hospital entry method">
        {[["directory","Hospital list"],["manual","Enter manually"]].map(([key,label]) => <label key={key} className={`cursor-pointer rounded-lg px-3 py-2.5 text-center text-xs font-bold ${mode===key ? 'bg-white text-[#087967] shadow-sm' : 'text-[#647D6E]'}`}>
          <input type="radio" name="hospital-method" value={key} checked={mode===key} onChange={() => setMode(key)} className="sr-only"/>{label}
        </label>)}
      </div>
      {mode === 'directory' ? loading ? <p className="!mb-0 text-sm text-[#698074]">Finding nearby hospitals…</p>
        : !hospitals.length ? <p className="!mb-0 text-sm text-[#698074]">No hospitals found. Choose “Enter manually.”</p>
        : <label className="block text-xs font-bold text-[#456357]">Nearby hospitals
          <select value={selected} required onChange={e => setSelected(e.target.value)} className={`${fieldClass} !mt-2`}>
            {hospitals.map(h => <option key={h._id} value={h._id}>{h.name} · {Number.isFinite(h.distanceMeters) ? `${(h.distanceMeters/1000).toFixed(1)} km away` : 'Location listed'}</option>)}
          </select>
        </label>
      : <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold text-[#456357] sm:col-span-2">Hospital name<input required minLength={2} maxLength={130} value={manual.name} onChange={e => setManual(s => ({ ...s, name: e.target.value }))} className={`${fieldClass} !mt-2`} placeholder="Hospital name"/></label>
          <label className="block text-xs font-bold text-[#456357] sm:col-span-2">Address (optional)<input maxLength={200} value={manual.address} onChange={e => setManual(s => ({ ...s, address: e.target.value }))} className={`${fieldClass} !mt-2`} placeholder="Road, area or landmark"/></label>
          <label className="block text-xs font-bold text-[#456357]">Latitude<input required type="number" min="20.5" max="26.7" step="any" value={manual.lat} onChange={e => setManual(s => ({ ...s, lat: e.target.value }))} className={`${fieldClass} !mt-2`} placeholder="23.8103"/></label>
          <label className="block text-xs font-bold text-[#456357]">Longitude<input required type="number" min="88" max="92.7" step="any" value={manual.lng} onChange={e => setManual(s => ({ ...s, lng: e.target.value }))} className={`${fieldClass} !mt-2`} placeholder="90.4125"/></label>
        </div>}
      {mode === 'directory' && chosen?.contact && <a className="!text-sm !font-semibold !text-[#087967] !underline" href={`tel:${chosen.contact}`}>Call selected hospital</a>}
      {error && <p role="alert" className="!mb-0 text-xs font-semibold text-red-700">{error}</p>}
      {success && <p role="status" className="!mb-0 text-xs font-semibold text-emerald-700">{success}</p>}
      <button type="submit" className={`${primaryButton} !w-full`} disabled={saving || busy || (mode === 'directory' && (loading || !selected))}>
        <MapPin size={16}/>{saving ? 'Saving…' : 'Save hospital destination'}
      </button>
    </form>}
    <p className="!mt-3 !mb-0 text-[11px] leading-relaxed text-[#899C8E]">Map data: © OpenStreetMap contributors, ODbL 1.0. Opening hours and capacity are not verified.</p>
  </Surface>;
}
