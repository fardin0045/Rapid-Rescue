import { CalendarClock, CheckCircle2, ClipboardList, MapPin, Truck } from 'lucide-react';
import { BlankState, MetricCard, StatePill, Surface, SurfaceHeader, tableClass, tableWrap } from '../../../components/dashboard/Primitives';

export default function DriverHistory({ assignments = [] }) {
  const completed = assignments.filter(trip => trip.status === 'COMPLETED').length;
  const ongoing = assignments.filter(trip => trip.active).length;
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3">
      <MetricCard title="All trips" value={assignments.length} icon={Truck}/>
      <MetricCard title="Completed" value={completed} icon={CheckCircle2}/>
      <MetricCard title="Active trips" value={ongoing} icon={MapPin} accent="gold"/>
    </div>
    <Surface>
      <SurfaceHeader icon={ClipboardList} title="Your response history" subtitle="Every accepted trip is saved to your account."/>
      {!assignments.length ? <BlankState icon={CalendarClock} title="No trips yet" text="When you accept and complete requests, your history will appear here."/>
      : <><div className="space-y-3 sm:hidden">{assignments.map(trip => <div key={trip._id} className="rounded-xl border border-[#E2EBE4] p-4">
        <div className="flex items-start justify-between gap-2"><b className="text-sm text-[#1F483D]">{trip.emergency?.incidentType || 'Emergency request'}</b><StatePill value={trip.status}/></div>
        <p className="!mb-1 !mt-2 !text-xs !text-[#7B8F82]">{trip.emergency?.district || 'Shared location'} · {trip.ambulance?.vehicleCode || 'Ambulance'}</p>
        <p className="!mb-0 !text-xs !text-[#7B8F82]">{trip.acceptedAt || trip.createdAt ? new Date(trip.acceptedAt || trip.createdAt).toLocaleString() : '—'}</p>
      </div>)}</div>
      <div className={`${tableWrap} hidden sm:block`}><table className={tableClass}><thead><tr><th>Request</th><th>Accepted</th><th>Ambulance</th><th>Hospital</th><th>Status</th></tr></thead>
        <tbody>{assignments.map(trip => <tr key={trip._id}><td><b>{trip.emergency?.incidentType || 'Emergency request'}</b><span className="block text-xs text-[#82958A]">{trip.emergency?.district || 'Location shared'}</span></td>
          <td>{trip.acceptedAt || trip.createdAt ? new Date(trip.acceptedAt || trip.createdAt).toLocaleString() : '—'}</td>
          <td>{trip.ambulance?.vehicleCode || '—'}</td><td>{trip.hospital?.name || 'Not selected'}</td>
          <td><StatePill value={trip.status}/></td>
        </tr>)}</tbody></table></div></>}
    </Surface>
  </div>;
}
