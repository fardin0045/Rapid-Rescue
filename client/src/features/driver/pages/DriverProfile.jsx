import { Ambulance, CheckCircle2, CreditCard, IdCard, MapPin, Phone, ShieldCheck, UserRound } from 'lucide-react';
import { StatePill, Surface, SurfaceHeader } from '../../../components/dashboard/Primitives';

export default function DriverProfile({ driver, user, gps }) {
  const rows = [
    ['Full name', driver.name], ['Email address', user?.email || '—'],
    ['Phone number', driver.phone || '—'], ['Driving licence', driver.licenseNumber || '—'],
    ['District', driver.district || '—'], ['Ambulance', driver.ambulance?.vehicleCode || 'Not assigned'],
    ['Provider', driver.provider?.name || '—'], ['Vehicle readiness', driver.ambulance?.serviceStatus || '—'],
  ];
  return <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(310px,.75fr)]">
    <Surface>
      <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-[#E2EBE4] pb-5">
        <div className="grid size-16 place-items-center rounded-[22px] bg-[#E8F6ED] text-2xl font-extrabold text-[#087967]">{driver.name?.charAt(0)?.toUpperCase() || 'D'}</div>
        <div className="flex-1"><h2 className="!mb-1 !text-xl !font-extrabold !text-[#193E33]">{driver.name}</h2>
          <p className="!mb-1 !text-sm !text-[#799083]">{driver.provider?.name || 'Ambulance provider'}</p>
          <StatePill value={driver.approval}/></div>
      </div>
      <h3 className="!mb-4 !text-base !font-extrabold !text-[#1E4B3D]">Personal and vehicle details</h3>
      <dl className="grid gap-3 sm:grid-cols-2">{rows.map(([label,value]) => <div key={label} className="rounded-xl border border-[#E2EBE4] bg-[#FCFDFC] p-3.5">
        <dt className="mb-1 text-xs font-semibold text-[#819385]">{label}</dt>
        <dd className="!m-0 break-words text-sm font-bold text-[#254B3D]">{value}</dd>
      </div>)}</dl>
    </Surface>
    <aside className="space-y-5">
      <Surface>
        <SurfaceHeader icon={Ambulance} title="Assigned ambulance" subtitle="Your provider controls vehicle readiness."/>
        <p className="!mb-3 !text-2xl !font-extrabold !text-[#1D4738]">{driver.ambulance?.vehicleCode || 'No vehicle'}</p>
        <StatePill value={driver.ambulance?.serviceStatus || 'inactive'}/>
      </Surface>
      <Surface>
        <SurfaceHeader icon={MapPin} title="Location sharing" subtitle="Last position saved to the platform."/>
        <p className="!mb-2 !text-sm !text-[#607568]">{driver.location ? `${Number(driver.location.lat).toFixed(5)}, ${Number(driver.location.lng).toFixed(5)}` : 'No location shared yet'}</p>
        <p className="!mb-3 !text-xs !text-[#8A9A8D]">{driver.location?.recordedAt ? new Date(driver.location.recordedAt).toLocaleString() : 'Waiting for GPS permission'}</p>
        <div className="rounded-xl bg-[#F2F8F2] p-3 text-xs text-[#567869]">{gps?.message || 'GPS updates require an active browser tab.'}</div>
      </Surface>
      <Surface className="!bg-[#FFFBF1]"><div className="flex items-start gap-3"><ShieldCheck size={23} className="shrink-0 text-[#A37E41]"/><p className="!mb-0 !text-sm !leading-relaxed !text-[#6B745F]">Account approval and vehicle readiness are managed by your provider and the platform team.</p></div></Surface>
    </aside>
  </div>;
}
