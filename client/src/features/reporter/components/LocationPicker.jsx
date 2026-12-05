import { useEffect, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { regions } from '../../../utils/constants';
import MapProvider from '../../../components/map/Map';
import { api } from '../../../services/api';
import { fieldClass, primaryButton } from '../../../components/dashboard/Primitives';

const inBangladesh = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng)
  && lat >= 20.5 && lat <= 26.7 && lng >= 88 && lng <= 92.7;

export function LocationPicker({ value, onChange, hospital }) {
  const [lat, setLat] = useState(String(value?.lat ?? '23.8103'));
  const [lng, setLng] = useState(String(value?.lng ?? '90.4125'));
  const [error, setError] = useState('');
  const [previewRoute, setPreviewRoute] = useState(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  // Reduce route-preview requests caused by small GPS fluctuations.
  const previewKey = value && Number.isFinite(value.lat) && Number.isFinite(value.lng)
    ? `${Number(value.lat).toFixed(3)}:${Number(value.lng).toFixed(3)}` : '';
  useEffect(() => {
    if (value) { setLat(String(value.lat)); setLng(String(value.lng)); }
  }, [value?.lat, value?.lng]);
  useEffect(() => {
    if (!previewKey || !hospital?._id) { setPreviewRoute(null); setPreviewBusy(false); return; }
    let active = true;
    setPreviewRoute(null);
    setPreviewBusy(true);
    const timeout = window.setTimeout(async () => {
      try {
        const [lat, lng] = previewKey.split(':');
        const params = new URLSearchParams({ lat, lng, hospitalId: String(hospital._id) });
        const response = await api(`/emergencies/hospital-route-preview?${params}`);
        if (active) setPreviewRoute(response?.route ?? null);
      } catch { if (active) setPreviewRoute(null); }
      finally { if (active) setPreviewBusy(false); }
    }, 400);
    return () => { active = false; clearTimeout(timeout); };
  }, [previewKey, hospital?._id]);

  function choose(p) {
    setError('');
    onChange({ ...p, locationSource: 'manual', locationRecordedAt: new Date().toISOString() });
  }
  function submit(event) {
    event.preventDefault();
    const nextLat = Number(lat), nextLng = Number(lng);
    if (!inBangladesh(nextLat, nextLng)) { setError('Enter valid coordinates within Bangladesh.'); return; }
    choose({ lat: nextLat, lng: nextLng });
  }
  return <div className="space-y-4">
    <MapProvider center={value || { lat: 23.8103, lng: 90.4125 }} destination={hospital || null} route={previewRoute} onPick={choose}/>
    {hospital && <p className="!mb-0 rounded-xl border border-[#CFE8DB] bg-[#F2F9F4] p-3 text-xs leading-5 text-[#336451]">
      <b>Hospital route preview:</b> {hospital.name}. {previewBusy ? 'Calculating road route…' : previewRoute?.source === 'osrm-road'
        ? `${(previewRoute.distanceMeters / 1000).toFixed(1)} km by road from your location (without traffic).`
        : 'Road preview unavailable; a destination pin is shown.'}
      <span className="block text-[#768E7D]">This is the second leg of the journey. Your driver will reach you first.</span>
    </p>}
    <div className="rounded-2xl border border-[#E1EBE2] bg-[#F8FBF8] p-3 sm:p-4">
      <label className="block text-xs font-bold text-[#456356]">Choose a city
        <select className={`${fieldClass} !mt-2`} aria-label="Choose a city" defaultValue=""
          onChange={event => {
            const region = regions.find(r => r[0] === event.target.value);
            if (region) choose({ lat: region[1], lng: region[2], district: region[0] });
          }}>
          <option value="" disabled>Select a city</option>
          {regions.map(region => <option key={region[0]} value={region[0]}>{region[0]}</option>)}
        </select>
      </label>
      <form onSubmit={submit} className="mt-3 grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <label className="text-xs font-bold text-[#456356]">Latitude
          <input type="number" step="any" min="20.5" max="26.7" value={lat} required onChange={e => setLat(e.target.value)} className={`${fieldClass} !mt-2`}/>
        </label>
        <label className="text-xs font-bold text-[#456356]">Longitude
          <input type="number" step="any" min="88" max="92.7" value={lng} required onChange={e => setLng(e.target.value)} className={`${fieldClass} !mt-2`}/>
        </label>
        <button type="submit" className={`${primaryButton} sm:!whitespace-nowrap`}><MapPin size={16}/>Use pin</button>
      </form>
      {error && <p role="alert" className="!mt-2 !mb-0 text-xs font-semibold text-red-700">{error}</p>}
    </div>
  </div>;
}
