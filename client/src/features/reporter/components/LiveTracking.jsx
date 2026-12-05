import { useEffect, useState } from 'react';
import { Ambulance, MapPin, Radio, ShieldCheck, Building2, Clock3, Navigation, Route, Crosshair } from 'lucide-react';
import MapProvider from '../../../components/map/Map';
import useRoadRoute, { routeSummary } from '../../../hooks/useRoadRoute';

export default function LiveTracking({ incident }) {
  const coords = incident?.incidentLocation?.coordinates;
  const patient = coords ? { lat: coords[1], lng: coords[0] } : null;
  const [socketPosition, setSocketPosition] = useState(null);
  useEffect(() => {
    setSocketPosition(null);
    const onLiveGps = event => {
      const info = event.detail;
      const pos = info?.location;
      if (String(info?.incidentId) !== String(incident?._id) ||
          !Number.isFinite(pos?.lat) || !Number.isFinite(pos?.lng)) return;
      setSocketPosition(pos);
    };
    window.addEventListener('rr:tracking-location', onLiveGps);
    return () => window.removeEventListener('rr:tracking-location', onLiveGps);
  }, [incident?._id]);
  const persistedPosition = incident?.driverLocation;
  const driverLocation = socketPosition && (!persistedPosition?.recordedAt ||
    new Date(socketPosition.recordedAt).getTime() > new Date(persistedPosition.recordedAt).getTime())
    ? socketPosition : persistedPosition;
  const assigned = Boolean(incident?.driver);
  const active = assigned && !['COMPLETED', 'CANCELLED', 'UNFULFILLED'].includes(incident?.state);
  const { data: journey, loading, error, reload } = useRoadRoute(
    active ? `/emergencies/${incident._id}/route?phase=${incident.state}-${incident.hospital?.lat ?? 'none'}` : null,
  );
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(interval);
  }, []);
  const hospital = incident?.hospital || incident?.preferredHospital || null;
  const transporting = incident?.state === 'TRANSPORTING';
  const direction = transporting ? 'To receiving hospital' : 'To patient';
  // Show the selected hospital pin early, while the actual navigation route
  // still goes to the Reporter until transport begins.
  const destination = journey?.destination?.type === 'hospital'
    ? journey.destination : hospital;
  const fallback = active && driverLocation && patient ? {
    source: 'straight-line',
    points: [[driverLocation.lat, driverLocation.lng],
      destination ? [destination.lat, destination.lng] : [patient.lat, patient.lng]],
  } : null;
  const route = journey?.route || fallback;
  const gpsTime = driverLocation?.recordedAt ? new Date(driverLocation.recordedAt).getTime() : 0;
  const isStale = gpsTime && now - gpsTime > 90_000;
  const estimated = journey?.route?.source === 'osrm-road' && journey.route.durationSeconds != null
    ? `${Math.max(1, Math.ceil(journey.route.durationSeconds / 60))} min` : 'Unavailable';
  const km = journey?.route?.source === 'osrm-road' && journey.route.distanceMeters != null
    ? `${(journey.route.distanceMeters / 1000).toFixed(1)} km` : 'Unavailable';

  return (
    <section className="min-w-0 space-y-4 rounded-[22px] border border-[#E1EAE3] bg-white p-3 shadow-[0_7px_24px_rgba(18,55,43,.045)] sm:p-5">
      <div className="flex flex-wrap items-start gap-3 !mb-3">
        <Radio size={20} className="text-[#0c6655]" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow !mb-1">LIVE EMERGENCY RESPONSE</p>
          <h2 className="!m-0 !text-lg !font-extrabold !text-[#193A34]">{transporting ? 'Ambulance going to hospital' : 'Track your ambulance'}</h2>
          <p className="muted small !my-1">
            {assigned ? `${incident.driver.name} · ${incident.vehicle?.vehicleCode || 'Assigned ambulance'}`
              : 'Waiting for an available ambulance'}
          </p>
        </div>
        {active && <button type="button" title="Refresh route" onClick={reload}
          className="!text-xs !text-[#0c6655]">Refresh</button>}
      </div>
      {patient && <MapProvider center={patient} driver={active ? driverLocation : null}
        route={route} destination={destination} navigation />}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <p className="!mb-1 flex items-center gap-1 text-xs text-slate-600"><Route size={15}/> Road distance</p>
          <strong className="text-lg text-[#18342e]">{km}</strong>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <p className="!mb-1 flex items-center gap-1 text-xs text-slate-600"><Clock3 size={15}/> Estimated time</p>
          <strong className="text-lg text-[#18342e]">{estimated}</strong>
        </div>
        <div className="col-span-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 sm:col-span-1">
          <p className="!mb-1 flex items-center gap-1 text-xs text-slate-600"><Navigation size={15}/> Journey</p>
          <strong className="text-sm text-[#18342e]">{assigned ? direction : 'Searching'}</strong>
        </div>
      </div>
      {active && driverLocation ? (
        <div className="rounded-xl border border-[#dce8e0] bg-[#f4faf7] p-3" role="status">
          <p className="!mb-1 flex items-center gap-2 text-sm font-semibold text-[#0c6655]">
            <Ambulance size={17}/> {isStale ? 'Waiting for fresh ambulance GPS' : 'Ambulance location sharing active'}
          </p>
          <p className="!mb-1 text-xs text-slate-700">{routeSummary(journey)}</p>
          <p className="!mb-0 text-xs text-slate-600">
            Last GPS update {new Date(driverLocation.recordedAt).toLocaleTimeString()}.
            {journey?.message ? ` ${journey.message}` : loading ? ' Checking road route…' : ''}
          </p>
          {error && <p className="!mt-1 !mb-0 text-xs text-amber-800">Road route unavailable: {error}. Location tracking can still work.</p>}
        </div>
      ) : assigned ? (
        <p className="rounded-xl border border-[#dce8e0] bg-[#f4faf7] p-3 text-sm" role="status">
          <ShieldCheck size={16} className="mr-2 inline"/>
          {active ? 'Driver assigned. Waiting for the next GPS update.' : 'The trip has ended.'}
        </p>
      ) : (
        <p className="rounded-xl border border-[#dce8e0] bg-[#f4faf7] p-3 text-sm" role="status">
          <MapPin size={16} className="mr-2 inline"/>Searching nearby ambulances. Your location is on the map.
        </p>
      )}
      {hospital && <div className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-white p-3">
        <Building2 size={21} className="shrink-0 text-[#0c6655]"/>
        <div className="text-sm">
          <b>{incident?.hospital ? 'Hospital destination' : 'Preferred hospital (not yet assigned)'}: {hospital.name}</b>
          <p className="!my-1 text-xs text-slate-600">{hospital.address || 'See location on map'} · Hospital availability must be confirmed.</p>
          {Number.isFinite(hospital.lat) && Number.isFinite(hospital.lng) &&
            <a target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0c6655]"
              href={`https://www.google.com/maps/search/?api=1&query=${hospital.lat},${hospital.lng}`}>
              <Navigation size={15}/> View hospital location
            </a>}
        </div>
      </div>}
    </section>
  );
}
