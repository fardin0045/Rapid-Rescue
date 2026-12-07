import { useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, Clock3, MapPin, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { api } from '../../../services/api';
import { fieldClass } from '../../../components/dashboard/Primitives';

/**
 * Optional, patient-centred hospital preference before SOS.
 * The server supplies nearby directory entries and validates a preference again
 * when the SOS is created. A missing directory must not prevent calling SOS.
 */
export default function NearbyHospitalChoice({ position, selected, onChange }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const key = position && Number.isFinite(position.lat) && Number.isFinite(position.lng)
    ? `${Number(position.lat).toFixed(3)}:${Number(position.lng).toFixed(3)}` : '';

  useEffect(() => {
    if (!key) { setItems([]); setLoading(false); return; }
    let mounted = true;
    setLoading(true);
    setError('');
    const timer = window.setTimeout(async () => {
      try {
        const [lat, lng] = key.split(':');
        const results = await api(`/emergencies/nearby-hospitals?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
        if (!mounted) return;
        setItems(Array.isArray(results) ? results : []);
      } catch (err) {
        if (!mounted) return;
        setItems([]);
        setError(err.message || 'Hospital directory is not available. You can still request an ambulance.');
      } finally { if (mounted) setLoading(false); }
    }, 350);
    return () => { mounted = false; clearTimeout(timer); };
  }, [key, refresh]);

  const options = useMemo(() => selected && !items.some(h => String(h._id) === String(selected._id))
    ? [selected, ...items] : items, [items, selected]);

  const select = (id) => onChange?.(options.find(h => String(h._id) === id) || null);

  return <section aria-labelledby="rr-hospital-choice-title" className="mt-4 rounded-[18px] border border-[#D9E8DD] bg-gradient-to-br from-[#F8FCF9] to-[#F7F9F2] p-3.5 sm:p-4">
    <div className="flex items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E4F3EA] text-[#0A7864]"><Building2 size={20}/></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id="rr-hospital-choice-title" className="!m-0 !text-sm !font-extrabold !text-[#18463A]">Preferred hospital</h3>
          <span className="rounded-full border border-[#E7D8AF] bg-[#FFF7E5] px-2 py-0.5 text-[10px] font-extrabold text-[#927037]">OPTIONAL</span>
        </div>
        <p className="!mb-0 !mt-1 !text-xs !leading-5 !text-[#688074]">
          Choose a nearby listed hospital now, or let the driver choose after reaching you.
        </p>
      </div>
      {position && <button type="button" onClick={() => setRefresh(value => value + 1)} disabled={loading}
        className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#DCEBDF] bg-white text-[#176B57] disabled:opacity-50"
        aria-label="Refresh nearby hospitals" title="Refresh nearby hospitals"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/></button>}
    </div>

    {!position ? <p className="!mb-0 !mt-3 rounded-xl bg-white p-3 text-xs text-[#698072]">First select your location or tap <b>Use my current location</b>.</p>
      : <div className="mt-3 space-y-2.5">
        <label htmlFor="rr-hospital-preference" className="!mb-0 !block !text-xs !font-bold !text-[#3B6051]">Hospital near your location</label>
        <select id="rr-hospital-preference" value={selected?._id ? String(selected._id) : ''} onChange={e => select(e.target.value)}
          className={`${fieldClass} !mt-0 !max-w-full`} disabled={loading && !options.length}>
          <option value="">No preference — driver can select</option>
          {options.map(h => <option key={String(h._id)} value={String(h._id)}>
            {h.name} {Number.isFinite(h.distanceMeters) ? `(${(h.distanceMeters / 1000).toFixed(1)} km away)` : ''}
          </option>)}
        </select>
        {loading && <p role="status" className="!m-0 flex items-center gap-1.5 text-xs text-[#6D8376]"><Clock3 size={14}/>Finding nearby hospitals…</p>}
        {error && <p role="status" className="!m-0 text-xs text-amber-800">{error} SOS is still available.</p>}
        {!loading && !error && !items.length && <p className="!m-0 text-xs text-[#6F8175]">No nearby hospitals in our directory. The driver can enter one later.</p>}
        {selected && <div className="rounded-xl border border-[#BDE4CE] bg-[#EAF7EF] p-3">
          <div className="flex items-start gap-2 text-[#0D7051]"><CheckCircle2 size={17} className="mt-0.5 shrink-0"/>
            <div className="min-w-0 flex-1"><b className="block text-xs">{selected.name}</b>
              {selected.address && <p className="!mb-0 !mt-1 !text-xs !text-[#527262]">{selected.address}</p>}
              <p className="!mb-0 !mt-1 !text-[11px] !text-[#527262]">Ambulance → you → hospital. The driver confirms hospital availability.</p>
            </div>
            <button type="button" onClick={() => onChange?.(null)} className="grid size-7 shrink-0 place-items-center rounded-lg hover:bg-[#D8F0E1]" aria-label="Clear preferred hospital"><X size={15}/></button>
          </div>
        </div>}
      </div>}
    <div className="mt-3 flex items-start gap-2 text-[11px] leading-4 text-[#7D826D]"><ShieldAlert size={14} className="mt-0.5 shrink-0"/><p className="!m-0">Hospital directory listings do not guarantee emergency capacity or patient acceptance. Selecting one never blocks SOS.</p></div>
  </section>;
}
