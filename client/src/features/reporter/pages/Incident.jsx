import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronDown, ClipboardList, Clock3, MapPinned, PhoneCall, ShieldAlert, XCircle } from 'lucide-react';
import { api, useRemote, time, date, short, labels } from '../../../lib';
import { Form, Field, Loading } from '../../../components/ui';
import { WorkTitle, Surface, SurfaceHeader, StatePill, Feedback, outlineButton } from '../../../components/dashboard/Primitives';
import LiveTracking from '../components/LiveTracking';
import FareEstimate from '../../../components/dashboard/FareEstimate';
import InvoicePaymentCard from '../../payments/components/InvoicePaymentCard';

export default function Incident({ incidentId }) {
  const params = useParams();
  const id = incidentId || params.id;
  const { data: incident, error, reload } = useRemote(id ? `/emergencies/${id}` : null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [showCompletedMap, setShowCompletedMap] = useState(false);
  if (!incident) return <div className="space-y-4"><Feedback error={error} onRetry={reload}/>
    {!error && <Surface><Loading/></Surface>}
    <Link className={outlineButton} to="/reporter/history"><ArrowLeft size={16}/>My requests</Link></div>;

  const state = incident.state;
  const events = Array.isArray(incident.events) ? incident.events : [];
  const canCancel = ['CREATED', 'SEARCHING', 'OFFERED'].includes(state);
  const status = labels[state] || String(state).replaceAll('_', ' ');

  return <div className="space-y-5 sm:space-y-6">
    <Link to="/reporter/history" className="!inline-flex !items-center !gap-2 !text-sm !font-semibold !text-[#377562] hover:!text-[#075A48]"><ArrowLeft size={16}/> All requests</Link>
    <WorkTitle eyebrow={`REQUEST / ${short(incident._id)}`} title={status}
      subtitle={`Requested ${date(incident.createdAt)}. Follow your emergency response below.`}
      tag={<StatePill value={state} type={state === 'COMPLETED' ? 'good' : ['CANCELLED','UNFULFILLED'].includes(state) ? 'bad' : 'warn'}/>}/>
    <Feedback error={error} onRetry={reload}/>
    {incident.preferredHospital && <div className="flex items-start gap-3 rounded-2xl border border-[#CFE8D9] bg-[#EFF9F2] p-4 text-sm text-[#285945]">
      <MapPinned size={20} className="mt-0.5 shrink-0 text-[#0B7C62]"/>
      <div className="min-w-0"><b className="block">{incident.hospital?.source === 'reporter_selected' ? 'Your preferred hospital is saved' : 'Hospital preference submitted'}</b>
        <p className="!mb-0 !mt-1">{incident.preferredHospital.name}. The ambulance first comes to your location, then goes to the hospital after pickup. The driver can change it if the hospital cannot accept the patient.</p>
      </div>
    </div>}

    {state === 'UNFULFILLED' && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#F6D5D5] bg-red-50 p-4 text-sm text-red-800">
      <ShieldAlert size={20} className="shrink-0"/><p className="!mb-0">No available ambulance was assigned. For immediate emergency assistance, call <a href="tel:999" className="!font-bold !text-red-800 !underline">999</a>.</p>
    </div>}
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.85fr)]">
      <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#DCEAE0] bg-[#ECF8F1] p-3.5"><p className="!mb-1 text-[11px] font-bold tracking-wide text-[#6B8173]">AMBULANCE</p><b className="block truncate text-sm text-[#205244]">{incident.vehicle?.vehicleCode || 'Searching'}</b></div>
          <div className="rounded-2xl border border-[#E5EBE3] bg-white p-3.5"><p className="!mb-1 text-[11px] font-bold tracking-wide text-[#6B8173]">DRIVER</p><b className="block truncate text-sm text-[#205244]">{incident.driver?.name || 'Not assigned yet'}</b></div>
          <div className="col-span-2 rounded-2xl border border-[#E5EBE3] bg-white p-3.5 sm:col-span-1"><p className="!mb-1 text-[11px] font-bold tracking-wide text-[#6B8173]">REQUEST STATUS</p><b className="block text-sm text-[#205244]">{status}</b></div>
        </div>
        {state === 'COMPLETED'
          ? incident.invoice
            ? <InvoicePaymentCard invoice={incident.invoice} onUpdated={reload}/>
            : <Surface className="!border-[#F0E2C5] !bg-[#FFFAED]"><h2 className="!mb-1 !text-base !font-extrabold !text-[#775E31]">Final invoice is being prepared</h2><p className="!mb-0 !text-sm !text-[#826D48]">Your trip is complete. The final fare needs administrator review before payment can be requested.</p></Surface>
          : <FareEstimate quote={incident.fareQuote} range={incident.fareEstimateRange} showBreakdown title="Your estimated ambulance cost" emptyText="Your estimate will appear when nearby eligible ambulances are contacted. Emergency dispatch is never delayed by pricing."/>}
        {state === 'COMPLETED' ? (
          <Surface className="!p-4 sm:!p-5">
            <button type="button" aria-expanded={showCompletedMap} onClick={() => setShowCompletedMap(value => !value)}
              className="!flex !min-h-12 !w-full !items-center !justify-between !gap-3 !rounded-xl !border-0 !bg-[#F1F8F3] !px-4 !py-3 !text-left !font-bold !text-[#235640] hover:!bg-[#E8F5ED]">
              <span className="flex items-center gap-2"><MapPinned size={19}/> {showCompletedMap ? 'Hide completed journey map' : 'View completed journey map'}</span>
              <ChevronDown size={17} className={`shrink-0 transition-transform ${showCompletedMap ? 'rotate-180' : ''}`}/>
            </button>
            {showCompletedMap && <div className="mt-4"><LiveTracking incident={incident} incidentId={id} driver={incident.driver} provider={incident.provider} vehicle={incident.vehicle}/></div>}
          </Surface>
        ) : <LiveTracking incident={incident} incidentId={id} driver={incident.driver} provider={incident.provider} vehicle={incident.vehicle}/>}

      </div>
      <aside className="min-w-0 space-y-4">
        <Surface>
          <SurfaceHeader icon={Clock3} title="Response timeline" subtitle="Updates to your request as they happen."/>
          {events.length ? <ol className="relative ml-2 border-l-2 border-[#DAE9DF] pl-5">
            {events.map((event,index) => <li key={event._id || index} className="relative pb-5 last:pb-0">
              <span className="absolute -left-[28px] top-1 grid size-3 place-items-center rounded-full border-[3px] border-white bg-[#0D8C6D] shadow-sm"/>
              <p className="!mb-1 text-sm font-bold capitalize text-[#29483B]">{labels[event.eventType] || String(event.eventType).replaceAll('_',' ').toLowerCase()}</p>
              <p className="!mb-0 text-xs text-[#86998E]">{time(event.createdAt)}</p>
            </li>)}
          </ol> : <p className="!mb-0 text-sm text-[#75867B]">Waiting for an update.</p>}
        </Surface>
        <Surface>
          <SurfaceHeader icon={ClipboardList} title="Your request details" subtitle="Add a landmark so your driver can find you."/>
          <Form submit="Save details" onSubmit={data => api(`/emergencies/${id}/details`, { method: 'PATCH', body: data })}>
            <Field label="Type of help" name="incidentType" defaultValue={incident.incidentType} maxLength={120}/>
            <Field label="Nearby landmark" name="landmark" defaultValue={incident.landmark} maxLength={200}/>
            <label>Additional notes<textarea name="notes" defaultValue={incident.notes} maxLength={1000} placeholder="A building name, gate number, or a useful landmark"/></label>
          </Form>
        </Surface>
        {canCancel && <Surface className="!border-[#F1E1DE]">
          <button type="button" onClick={() => setCancelOpen(v => !v)} aria-expanded={cancelOpen}
            className="!inline-flex !items-center !gap-2 !border-0 !bg-transparent !p-0 !font-bold !text-[#B52E3C] hover:!bg-transparent">
            <XCircle size={18}/>Cancel request
          </button>
          {cancelOpen && <div className="mt-4 rounded-xl bg-red-50 p-3">
            <p className="!text-sm !text-red-800">Cancel only if assistance is no longer needed. This action cannot be undone.</p>
            <Form submit="Confirm cancellation" onSubmit={data => api(`/emergencies/${id}/cancel`, { method: 'POST', body: data })}>
              <Field label="Reason for cancellation" name="reason" required maxLength={120}/>
            </Form>
          </div>}
        </Surface>}
        <a href="tel:999" className="!flex !items-center !justify-center !gap-2 !rounded-xl !border !border-[#F5D4D7] !bg-[#FFF5F5] !p-3.5 !font-bold !text-[#B52E3C] hover:!bg-[#FFEEEE]"><PhoneCall size={18}/> Real emergency? Call 999</a>
      </aside>
    </div>
  </div>;
}
