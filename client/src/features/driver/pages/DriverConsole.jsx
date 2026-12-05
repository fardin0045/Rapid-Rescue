import { useEffect, useState } from 'react';
import {
  Activity, AlertCircle, Ambulance, ArrowRight, Banknote, CheckCircle2, Clock3,
  Crosshair, Gauge, MapPin, Navigation, Radio, RefreshCw, Route,
  ShieldCheck, Timer, Truck, Wifi, WifiOff,
} from 'lucide-react';
import MapProvider from '../../../components/map/Map';
import FareEstimate, { formatPaisa } from '../../../components/dashboard/FareEstimate';
import useRoadRoute, { routeSummary } from '../../../hooks/useRoadRoute';
import HospitalPicker from '../components/HospitalPicker';
import TripPaymentDialog from '../components/TripPaymentDialog';
import {
  BlankState, Feedback, MetricCard, StatePill, Surface, SurfaceHeader,
  outlineButton, primaryButton,
} from '../../../components/dashboard/Primitives';

const nextStep = {
  ASSIGNED: ['EN_ROUTE', 'Start journey'], EN_ROUTE: ['ARRIVED', 'Mark arrived'],
  ARRIVED: ['TRANSPORTING', 'Start hospital transport'], TRANSPORTING: ['COMPLETED', 'Complete trip'],
};
const stages = ['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'TRANSPORTING', 'COMPLETED'];
const titles = {
  ASSIGNED: 'Ambulance assigned', EN_ROUTE: 'Going to patient', ARRIVED: 'At patient location',
  TRANSPORTING: 'Going to hospital', COMPLETED: 'Trip completed',
};
const validLocation = loc => loc && Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lng))
  && loc.lat !== '' && loc.lng !== '' && Number(loc.lat) >= -90 && Number(loc.lat) <= 90 && Number(loc.lng) >= -180 && Number(loc.lng) <= 180;
const asLocation = loc => validLocation(loc) ? {...loc, lat: Number(loc.lat), lng: Number(loc.lng)} : null;
const formatTime = time => { const d = new Date(time); return time && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString() : 'Not yet received'; };

function CurrentTrip({ activeTrip, driver, gps, busy, onAdvance, onHospitalSaved }) {
  const { data: journey, error: routeError, loading: routeLoading, reload: refreshRoute } = useRoadRoute(
    `/drivers/me/assignments/${activeTrip._id}/route?phase=${activeTrip.status}-${activeTrip.hospital?.lat ?? 'none'}`,
  );
  const position = asLocation(gps?.position) ?? asLocation(driver?.location);
  const patient = asLocation(activeTrip.emergency?.location);
  const hospital = activeTrip.hospital;
  const hospitalLocation = asLocation(hospital);
  const toHospital = activeTrip.status === 'TRANSPORTING';
  const destination = toHospital && hospitalLocation ? hospitalLocation : patient;
  const next = nextStep[activeTrip.status];
  const canAdvance = Boolean(next) && (next[0] !== 'TRANSPORTING' || Boolean(hospitalLocation));
  const directionsHref = destination && `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}&travelmode=driving`;
  const route = journey?.route;
  const isRoad = route?.source === 'osrm-road' || route?.source === 'live-routing';
  const distance = isRoad && Number.isFinite(route?.distanceMeters) ? `${(route.distanceMeters / 1000).toFixed(1)} km` : 'Unavailable';
  const duration = isRoad && Number.isFinite(route?.durationSeconds) ? `${Math.ceil(route.durationSeconds / 60)} min` : 'Unavailable';

  return <div className="space-y-5">
    <Surface className="!border-[#CFE7D8] !bg-[#F0FAF3]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-[15px] bg-[#DBF1E4] text-[#087967]"><Ambulance size={25}/></span>
          <div><p className="!mb-1 text-[11px] font-extrabold tracking-widest text-[#7A927F]">ACTIVE EMERGENCY</p>
            <h2 className="!mb-0 !text-xl !font-extrabold !text-[#173A31]">{titles[activeTrip.status] || 'Current journey'}</h2></div></div>
        <StatePill value={activeTrip.status}/>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Trip progress">
        {stages.slice(0,4).map((stage,index) => <div key={stage} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${stages.indexOf(activeTrip.status) >= index ? 'border-[#BDE3CB] bg-white text-[#117354]' : 'border-[#DFE8E2] bg-white/50 text-[#9CAC9F]'}`}>
          {stages.indexOf(activeTrip.status) > index ? <CheckCircle2 size={17} className="shrink-0"/> : <span className="grid size-5 shrink-0 place-items-center rounded-full border border-current">{index+1}</span>}
          <span>{['Assigned','To patient','Arrived','To hospital'][index]}</span>
        </div>)}
      </div>
    </Surface>

    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(310px,.82fr)]">
      <div className="min-w-0 space-y-4">
        <Surface className="!p-3 sm:!p-5">
          <SurfaceHeader icon={Navigation} title={toHospital ? 'Route to hospital' : 'Route to patient'}
            subtitle={toHospital ? hospital?.name || 'Selected hospital' : 'Live ambulance location and driving route.'}
            action={<button type="button" className={outlineButton} onClick={refreshRoute} disabled={routeLoading} aria-label="Refresh route"><RefreshCw size={16}/>Refresh</button>}/>
          {patient ? <MapProvider center={patient} driver={position} route={route} destination={toHospital ? journey?.destination || hospitalLocation : hospitalLocation} navigation/>
          : <BlankState icon={MapPin} title="Patient location unavailable" text="Waiting for the location sent with the emergency request."/>}
          {hospitalLocation && !toHospital && <p className="!mb-0 !mt-3 rounded-xl border border-[#DAEBDD] bg-[#F2F9F3] p-3 text-xs leading-5 text-[#426553]">
            <b>Two-stage route:</b> First reach the patient (green route). After pickup and <b>Start hospital transport</b>, navigation switches to <b>{hospital.name}</b>.
          </p>}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#DDEAE2] bg-[#F5FAF6] p-4"><p className="!mb-1 flex items-center gap-2 !text-xs !text-[#6F8577]"><Route size={16}/>Road distance</p><b className="text-xl text-[#194639]">{distance}</b></div>
            <div className="rounded-xl border border-[#DDEAE2] bg-[#F5FAF6] p-4"><p className="!mb-1 flex items-center gap-2 !text-xs !text-[#6F8577]"><Clock3 size={16}/>Travel time</p><b className="text-xl text-[#194639]">{duration}</b></div>
          </div>
          {routeError ? <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">Road route unavailable: {routeError}. Live location can still work.</div>
          : <p className="!mt-3 !mb-0 !text-xs !text-[#72897B]">{journey?.message || (routeLoading ? 'Calculating road route…' : 'Travel estimates do not include traffic conditions or emergency priority.')}</p>}
          {route?.steps?.length > 0 && isRoad && <details className="mt-4 rounded-xl border border-[#E1E9DF] bg-white p-3">
            <summary className="cursor-pointer text-sm font-bold text-[#255444]">Show turn-by-turn directions</summary>
            <ol className="mt-3 space-y-2 pl-4 text-sm text-[#546A61]">{route.steps.filter(s => s.name || s.distanceMeters > 0).slice(0,6).map((s,index) =>
              <li key={index}>{s.type === 'depart' ? 'Start' : (s.modifier ? `${s.type} ${s.modifier}` : s.type.replaceAll('_',' '))}{s.name ? ` on ${s.name}` : ''}</li>)}</ol>
          </details>}
        </Surface>
        <Surface className="!p-4 sm:!p-5">
          <SurfaceHeader icon={Gauge} title="Journey controls" subtitle="Update each stage only after completing it, while stationary."/>
          <div className="flex flex-wrap gap-3">
            {directionsHref && <a className={outlineButton} href={directionsHref} target="_blank" rel="noopener noreferrer"><Navigation size={17}/>Open directions</a>}
            {next && <button type="button" className={primaryButton} disabled={busy || !canAdvance} onClick={() => onAdvance(activeTrip._id, next[0])}>
              {next[1]} <ArrowRight size={17}/></button>}
          </div>
          {next?.[0] === 'TRANSPORTING' && !hospitalLocation && <p className="!mt-3 !mb-0 text-xs font-semibold text-amber-800">Choose a hospital destination first.</p>}
        </Surface>
      </div>
      <aside className="min-w-0 space-y-4">
        <Surface>
          <SurfaceHeader icon={MapPin} title="Patient location" subtitle="Use the shared pin to find the person."/>
          {patient && <p className="!mb-2 !font-bold !text-[#284D40]">{patient.lat.toFixed(5)}, {patient.lng.toFixed(5)}</p>}
          <p className="!mb-2 !text-xs !text-[#77887E]">{activeTrip.emergency?.district || 'Shared location'}</p>
          <div className="rounded-xl bg-[#F1F7F2] p-3 text-xs leading-relaxed text-[#637C6C]">
            <span className="flex items-center gap-2 font-bold text-[#195542]"><Crosshair size={16}/>Your GPS</span>
            <span className="mt-1 block">{position ? `${position.lat.toFixed(5)}, ${position.lng.toFixed(5)}` : 'Waiting for GPS'}</span>
            <span className="mt-1 block">{formatTime(position?.recordedAt)}</span>
          </div>
        </Surface>
        <FareEstimate quote={activeTrip.fareQuote} compact showBreakdown title="Estimated trip fare" emptyText="Fare estimate is not available yet. You can continue the emergency response; contact the provider if a price confirmation is needed."/>
        <HospitalPicker assignmentId={activeTrip._id} current={hospital} busy={busy} onSaved={onHospitalSaved}/>
        <Surface className="!bg-[#FBFAF4]">
          <div className="flex items-start gap-3"><ShieldCheck size={22} className="shrink-0 text-[#9D7D41]"/>
            <p className="!mb-0 !text-sm !leading-relaxed !text-[#5E7165]">Confirm with the receiving hospital before transport. Never use the trip controls while driving.</p></div>
        </Surface>
      </aside>
    </div>
  </div>;
}

export default function DriverConsole({ driver, gps, busy, activeTrip, offers = [], onToggle, onRespond, onAdvance, onHospitalSaved, recentCompletedTrip, onPaymentUpdated }) {
  const [now, setNow] = useState(Date.now());
  const [paymentTrip, setPaymentTrip] = useState(null);
  const [paymentStage, setPaymentStage] = useState('complete');
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()),1000); return () => clearInterval(id); },[]);
  const online = driver.availability === 'available';
  const blocked = [];
  if (!driver.readiness?.approved) blocked.push('Driver and provider approval are required.');
  if (!driver.readiness?.ambulanceReady) blocked.push('Your provider must mark the ambulance Ready.');
  if (!driver.readiness?.freshGps) blocked.push('Allow an accurate GPS location.');
  const canGoOnline = blocked.length === 0 && driver.readiness?.noActiveTrip;

  return <div className="space-y-5">
    {!online && blocked.length > 0 && driver.availability !== 'busy' && <div className="flex items-start gap-3 rounded-2xl border border-[#F0E2C5] bg-[#FFFBF0] p-4 text-sm text-[#775D30]">
      <AlertCircle size={20} className="mt-0.5 shrink-0"/><div><b>Before going online</b><p className="!mt-1 !mb-0">{blocked.join(' ')}</p></div>
    </div>}
    {offers.map(offer => <Surface key={offer._id} className="!border-[#F0D6D6] !bg-[#FFFCFC]">
      <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-[#C12F40]"><Radio size={20}/><h2 className="!mb-0 !text-lg !font-extrabold">New emergency request</h2></div>
        <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-sm font-extrabold text-[#B82D38]"><Timer size={15}/>{Math.max(0,Math.ceil((new Date(offer.expiresAt).getTime()-now)/1000))}s left</span></div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div><p className="!mb-1 !text-xs !text-[#85958A]">Request</p><b className="text-[#274A3D]">{offer.emergency?.incidentType || 'Ambulance requested'}</b></div>
        <div><p className="!mb-1 !text-xs !text-[#85958A]">Location</p><b className="text-[#274A3D]">{offer.emergency?.district || 'Shared on map'}</b></div>
        <div><p className="!mb-1 !text-xs !text-[#85958A]">Straight-line distance</p><b className="text-[#274A3D]">{offer.estimatedDistanceMeters == null ? 'Unavailable' : `${(offer.estimatedDistanceMeters/1000).toFixed(1)} km`}</b></div>
      </div>
      {offer.emergency?.preferredHospital && <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#CEE7D8] bg-[#F1F9F3] p-3 text-xs text-[#245B46]">
        <MapPin size={16} className="mt-0.5 shrink-0"/>
        <span><b>Reporter preferred hospital:</b> {offer.emergency.preferredHospital.name}. Navigate to the patient first; hospital availability must be confirmed.</span>
      </div>}
      <div className="mt-4"><FareEstimate quote={offer.fareQuote} compact showBreakdown title="Estimated trip fare" emptyText="Fare estimate is unavailable for this offer. Emergency dispatch is not delayed by pricing."/></div>
      <div className="mt-4 flex flex-wrap gap-2"><button className={primaryButton} disabled={busy || !online || !!activeTrip || new Date(offer.expiresAt) <= now} onClick={() => onRespond(offer._id,'accept')}><CheckCircle2 size={18}/>Accept request</button>
        <button className={outlineButton} disabled={busy || new Date(offer.expiresAt) <= now} onClick={() => onRespond(offer._id,'decline')}>Decline</button></div>
    </Surface>)}
    {!activeTrip && !offers.length && recentCompletedTrip && <Surface className="!border-[#D5E7D9] !bg-gradient-to-r !from-[#F1F9F3] !to-white">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#DDF1E5] text-[#08735A]"><CheckCircle2 size={25}/></span>
          <div>
            <p className="!mb-1 text-xs font-extrabold uppercase tracking-wider text-[#72907B]">Most recent response</p>
            <h2 className="!mb-1 !text-lg !font-extrabold !text-[#174233]">Journey completed</h2>
            <p className="!mb-0 !text-sm !text-[#657E6F]">{recentCompletedTrip.hospital?.name || 'Hospital destination'} · {recentCompletedTrip.ambulance?.vehicleCode || 'Ambulance'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right">
            <p className="!mb-1 text-xs font-bold text-[#6B8675]">{recentCompletedTrip.invoice?.invoiceStatus === 'ISSUED' ? 'Final fare' : 'Invoice'}</p>
            <p className="!mb-0 text-lg font-extrabold text-[#145D45]">{recentCompletedTrip.invoice?.invoiceStatus === 'ISSUED' && recentCompletedTrip.invoice?.finalTotalPaisa != null
              ? formatPaisa(recentCompletedTrip.invoice.finalTotalPaisa) : 'Needs review'}</p>
            <StatePill value={recentCompletedTrip.invoice?.invoiceStatus !== 'ISSUED' ? 'NEEDS REVIEW' : recentCompletedTrip.invoice?.paymentStatus === 'PAID' ? 'PAID' : 'PAYMENT PENDING'}/>
          </div>
          {recentCompletedTrip.invoice?.invoiceStatus === 'ISSUED' && recentCompletedTrip.invoice?.paymentStatus !== 'PAID' &&
           !(recentCompletedTrip.invoice?.paymentStatus === 'PENDING' && recentCompletedTrip.invoice?.paymentMethod === 'SSLCOMMERZ') &&
            <button type="button" className={outlineButton} onClick={() => { setPaymentStage('payment'); setPaymentTrip(recentCompletedTrip); }}>
              <Banknote size={17}/>Review payment
            </button>}
        </div>
      </div>
      {recentCompletedTrip.invoice?.invoiceStatus !== 'ISSUED' && <p className="!mb-0 !mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">The trip was completed, but its final invoice requires review. No unconfirmed fare should be collected.</p>}
    </Surface>}
    {activeTrip ? <CurrentTrip activeTrip={activeTrip} driver={driver} gps={gps} busy={busy} onAdvance={(id, status) => {
      if (status === 'COMPLETED') {
        setPaymentStage('complete'); setPaymentTrip(activeTrip); return;
      }
      return onAdvance(id, status);
    }} onHospitalSaved={onHospitalSaved}/>
    : !offers.length && <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,.8fr)]">
      <Surface className="flex min-h-[310px] flex-col items-center justify-center !bg-gradient-to-br !from-white !to-[#F0F9F3] text-center">
        <span className="mb-5 grid size-20 place-items-center rounded-[28px] bg-[#DFEEE5] text-[#087967]"><Radio size={34}/></span>
        <h2 className="!mb-2 !text-2xl !font-extrabold !text-[#163C33]">{online ? 'Ready for the next request' : 'You are offline'}</h2>
        <p className="!mb-5 max-w-md !text-sm !leading-relaxed !text-[#6A8076]">{online ? 'Keep your GPS active. A nearby ambulance request will appear here when available.' : 'Go online when you are ready and have an approved, available ambulance.'}</p>
        <StatePill value={driver.approval}/>
      </Surface>
      <Surface>
        <SurfaceHeader icon={Crosshair} title="Live location" subtitle="Your current GPS sharing status."/>
        <p className="!mb-3 !text-sm !text-[#63796D]">{gps?.message || 'Waiting for device location.'}</p>
        <div className="mb-4 rounded-xl bg-[#F3F8F4] p-3 text-xs text-[#607B6C]">
          {driver.location ? `${Number(driver.location.lat).toFixed(5)}, ${Number(driver.location.lng).toFixed(5)} · ${formatTime(driver.location.recordedAt)}` : 'No GPS saved yet'}
        </div>
        <button type="button" className={outlineButton} disabled={driver.availability !== 'offline' && gps?.enabled} onClick={() => gps?.setEnabled?.(!gps?.enabled)}>
          <Crosshair size={17}/>{gps?.enabled ? 'Pause location' : 'Enable location'}
        </button>
        <p className="!mt-3 !mb-0 text-xs text-[#83968A]">Location updates need browser permission and an active tab.</p>
      </Surface>
    </div>}
    {paymentTrip && <TripPaymentDialog key={`${paymentTrip._id}-${paymentStage}`} trip={paymentTrip}
      initialStage={paymentStage} onClose={() => setPaymentTrip(null)}
      onComplete={onAdvance} onUpdated={onPaymentUpdated}/>}
  </div>;
}
