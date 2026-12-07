import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ambulance, ArrowRight, CheckCircle2, Crosshair, HeartPulse,
  History, MapPin, Navigation, PhoneCall, Radio, ShieldCheck,
} from 'lucide-react';
import { api, requestId, useRemote, short, time, translations } from '../../../lib';
import { useUserLocation } from '../../location/UserLocation';
import { LocationPicker } from '../components/LocationPicker';
import NearbyHospitalChoice from '../components/NearbyHospitalChoice';
import { BlankState, Feedback, Surface, SurfaceHeader, WorkTitle, primaryButton, outlineButton, StatePill } from '../../../components/dashboard/Primitives';

export default function Reporter() {
  const navigate = useNavigate();
  const [position, setPosition] = useState(null);
  const [preferredHospital, setPreferredHospital] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lang, setLang] = useState('en');
  const currentLocation = useUserLocation();
  useEffect(() => {
    if (currentLocation) setPosition(previous => previous?.locationSource === 'manual' ? previous : currentLocation);
  }, [currentLocation]);
  // A meaningful change of pick-up location invalidates the earlier hospital preference.
  // Small GPS fluctuations should not repeatedly clear a selected destination.
  useEffect(() => {
    if (!preferredHospital || !position) return;
    const latRad = Math.PI / 180;
    const latDelta = (position.lat - preferredHospital.pickupLat) * 111_000;
    const lngDelta = (position.lng - preferredHospital.pickupLng) * 111_000 * Math.cos(position.lat * latRad);
    if (Number.isFinite(latDelta) && Number.isFinite(lngDelta) && Math.hypot(latDelta, lngDelta) > 300) {
      setPreferredHospital(null);
    }
  }, [position?.lat, position?.lng, preferredHospital]);

  function choosePreferredHospital(hospital) {
    setPreferredHospital(hospital && position ? {
      ...hospital, pickupLat: position.lat, pickupLng: position.lng,
    } : null);
  }

  const key = useRef(requestId());
  const submitting = useRef(false);
  const history = useRemote('/emergencies/my');
  const active = history.data?.find(e => !['COMPLETED', 'CANCELLED', 'UNFULFILLED'].includes(e.state));
  const t = translations[lang];

  async function locate() {
    setError('');
    if (!navigator.geolocation) throw new Error('Device location is unavailable. Choose a pin on the map.');
    return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
      p => {
        const value = {
          lat: p.coords.latitude, lng: p.coords.longitude, accuracyMeters: p.coords.accuracy,
          locationSource: 'device', locationRecordedAt: new Date(p.timestamp).toISOString(),
        };
        setPosition(value); resolve(value);
      },
      () => reject(new Error('Location permission denied or timed out. Choose a pin on the map and try again.')),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    ));
  }
  async function sos() {
    if (busy || submitting.current) return;
    if (active) { navigate(`/reporter/emergencies/${active._id}`); return; }
    submitting.current = true; setBusy(true); setError('');
    try {
      const p = position || await locate();
      const created = await api('/emergencies', {
        method: 'POST', body: {
          ...p, locationRecordedAt: p.locationSource === 'manual' ? new Date().toISOString() : p.locationRecordedAt,
          idempotencyKey: key.current,
          ...(preferredHospital?._id ? { preferredHospitalId: String(preferredHospital._id) } : {}),
        },
      });
      navigate(`/reporter/emergencies/${created._id}`);
    } catch (err) { setError(err.message); }
    finally { submitting.current = false; setBusy(false); }
  }
  async function refreshLocation() {
    setBusy(true);
    try { await locate(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return <div className="space-y-5 sm:space-y-6">
    <WorkTitle eyebrow="EMERGENCY ASSISTANCE" title="Get help, step by step."
      subtitle="Choose where you need help, send your request, and track your ambulance on the map."
      action={<button type="button" onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
        className={outlineButton} aria-label={lang === 'en' ? 'Show Bangla labels' : 'Show English labels'}>
        {lang === 'en' ? 'বাংলা' : 'English'}
      </button>}/>

    {active && <Link to={`/reporter/emergencies/${active._id}`} className="!flex !items-center !justify-between !gap-3 !rounded-2xl !border !border-[#BBE3D1] !bg-[#E9F8EF] !p-4 !text-[#135A49] hover:!bg-[#DFF3E8]">
      <span className="flex items-center gap-3"><Radio className="shrink-0" size={20}/>
        <span><b className="block text-sm sm:text-base">Your ambulance request is active</b><small className="block opacity-80">Reference: {short(active._id)}</small></span></span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-extrabold sm:text-sm">Track now <ArrowRight size={16}/></span>
    </Link>}

    <Feedback error={error || history.error}/>
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(330px,0.82fr)_minmax(0,1.35fr)]">
      <Surface className="!p-4 sm:!p-6">
        <SurfaceHeader icon={HeartPulse} title="Request an ambulance" subtitle="Choose your location, optionally pick a hospital, then send SOS." color="#C23542"
          action={<span className="text-[11px] font-bold text-[#9C7B46]">LOCATION & SOS</span>}/>
        <div className={`mt-4 flex items-start gap-3 rounded-xl border p-3.5 ${position ? 'border-[#CFE8DA] bg-[#F0FAF4]' : 'border-[#E9E4D4] bg-[#FFFBF1]'}`} aria-live="polite">
          <MapPin size={20} className={`mt-0.5 shrink-0 ${position ? 'text-[#0B7C62]' : 'text-[#B08A46]'}`}/>
          <div className="min-w-0 flex-1">
            <p className="!mb-1 !text-sm !font-bold !text-[#214B3F]">{position ? 'Location selected' : 'Select your location first'}</p>
            <p className="!mb-1 !text-sm !text-[#60766A]">{position ? `${Number(position.lat).toFixed(5)}, ${Number(position.lng).toFixed(5)}` : 'Tap the map or use your current location.'}</p>
            {position && <p className="!mb-0 !text-xs !text-[#7A8E81]">{position.locationSource === 'device' ? 'Device GPS' : 'Map pin'}
              {position.accuracyMeters != null ? ` · ±${Math.round(position.accuracyMeters)} m` : ''}
              {position.locationRecordedAt ? ` · ${time(position.locationRecordedAt)}` : ''}</p>}
          </div>
          {position && <CheckCircle2 size={18} className="shrink-0 text-[#0B7C62]"/>}
        </div>
        <button className={`${outlineButton} !mt-3 !w-full`} disabled={busy} onClick={refreshLocation} type="button">
          <Crosshair size={17}/>{busy ? 'Finding location…' : 'Use my current location'}
        </button>
        <NearbyHospitalChoice position={position} selected={preferredHospital} onChange={choosePreferredHospital}/>
        <button type="button" onClick={sos} disabled={busy || !!active} aria-busy={busy}
          className="sos-glow !mt-4 !flex !min-h-[142px] sm:!min-h-[164px] !w-full !flex-col !items-center !justify-center !gap-2 !rounded-[20px] !border !border-[#B52636] !bg-gradient-to-br !from-[#D23A45] !to-[#A92333] !px-4 !py-5 !text-white hover:!from-[#BF2E3B] hover:!to-[#981C2D] disabled:!opacity-70">
          <span className="grid size-14 place-items-center rounded-2xl bg-white/20"><Ambulance size={30}/></span>
          <strong className="text-2xl font-extrabold">{busy ? 'Sending request…' : 'Emergency SOS'}</strong>
          <span className="!text-sm !font-medium !text-white/90">{active ? 'Open your active request above' : t.sos || 'Request an ambulance'}</span>
        </button>

        <div className="mt-5 flex items-start gap-3 border-t border-[#E8EEE8] pt-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-red-50 text-[#BD303B]"><PhoneCall size={18}/></span>
          <div className="min-w-0 flex-1"><b className="block text-sm text-[#2B4740]">Need urgent real-world help?</b>
            <p className="!mb-0 !text-xs !leading-relaxed !text-[#6B7E73]">Service coverage may be limited. Call the national emergency number.</p></div>
          <a href="tel:999" className="!shrink-0 !font-extrabold !text-[#B82D39]">999</a>
        </div>
      </Surface>

      <Surface className="min-w-0 !p-3 sm:!p-5">
        <div className="px-1 sm:px-0"><SurfaceHeader icon={Navigation} title="Where should we send help?"
          subtitle="Move the map pin to the exact place where help is needed."
          action={<span className="text-[11px] font-bold text-[#9C7B46]">PICK-UP MAP</span>}/></div>
        <LocationPicker value={position} onChange={setPosition} hospital={preferredHospital}/>
      </Surface>
    </div>

    <div className="grid gap-3 md:grid-cols-3" aria-label="How your request works">
      {[
        [MapPin, '1. Share location', 'Select your pick-up point or use GPS.'],
        [HeartPulse, '2. Hospital (optional)', 'Choose a nearby hospital or skip this step.'],
        [Ambulance, '3. Send SOS', 'Follow the driver to you, then to hospital.'],
      ].map(([Icon, title, copy]) => <div key={title} className="flex items-center gap-3 rounded-2xl border border-[#DFE9DF] bg-white p-3.5 sm:p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E8F6EE] text-[#0D7864]"><Icon size={19}/></span>
        <div><p className="!mb-0 !text-sm !font-bold !text-[#284A3E]">{title}</p><p className="!mb-0 !text-xs !leading-relaxed !text-[#6A7F74]">{copy}</p></div>
      </div>)}
    </div>
  </div>;
}
