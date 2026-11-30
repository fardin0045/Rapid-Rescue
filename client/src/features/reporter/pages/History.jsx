import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, Plus, RefreshCw } from 'lucide-react';
import { useRemote, short, date } from '../../../lib';
import { WorkTitle, Surface, StatePill, BlankState, Feedback, tableClass, tableWrap, primaryButton, outlineButton } from '../../../components/dashboard/Primitives';

export default function HistoryPage() {
  const { data, error, reload } = useRemote('/emergencies/my');
  const requests = Array.isArray(data) ? data : [];
  return <div className="space-y-5">
    <WorkTitle eyebrow="MY REQUESTS" title="Your emergency requests" subtitle="See past requests and keep track of any active ambulance response."
      action={<Link to="/reporter" className={primaryButton}><Plus size={17}/> New request</Link>}/>
    <Feedback error={error} onRetry={reload}/>
    <Surface>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="!mb-1 !text-lg !font-extrabold !text-[#183A31]">Request history</h2>
          <p className="!mb-0 !text-sm !text-[#75897D]">{data ? `${requests.length} saved request${requests.length === 1 ? '' : 's'}` : 'Loading saved requests'}</p></div>
        <button type="button" onClick={reload} className={outlineButton}><RefreshCw size={15}/>Refresh</button>
      </div>
      {!data && !error ? <div className="py-10 text-center text-sm text-[#7B8C82]" role="status">Loading requests…</div>
      : !requests.length ? <BlankState icon={ClipboardList} title="No requests yet" text="When you request an ambulance, you can follow it here."
        action={<Link className={primaryButton} to="/reporter">Request an ambulance <ArrowRight size={16}/></Link>}/>
      : <>
        <div className="space-y-3 sm:hidden">{requests.map(item => <Link to={`/reporter/emergencies/${item._id}`} key={item._id}
          className="!block !rounded-xl !border !border-[#E2EAE3] !bg-white !p-4 hover:!bg-[#F7FCF8]">
          <div className="flex items-start justify-between gap-3"><b className="text-sm text-[#294E42]">Request {short(item._id)}</b><StatePill value={item.state}/></div>
          <p className="!my-2 text-xs text-[#70867A]">{date(item.createdAt)} · {item.district || item.locationSource || 'Location shared'}</p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0D7963]">View request <ArrowRight size={14}/></span>
        </Link>)}</div>
        <div className={`${tableWrap} hidden sm:block`}><table className={tableClass}>
          <thead><tr><th>Request</th><th>Date</th><th>Location</th><th>Status</th><th/></tr></thead>
          <tbody>{requests.map(item => <tr key={item._id}><td><b>#{short(item._id)}</b></td><td>{date(item.createdAt)}</td>
            <td>{item.district || item.locationSource || 'Location shared'}</td><td><StatePill value={item.state}/></td>
            <td><Link className="!inline-flex !items-center !gap-1 !font-bold !text-[#087967]" to={`/reporter/emergencies/${item._id}`}>Details <ArrowRight size={15}/></Link></td>
          </tr>)}</tbody></table></div>
      </>}
    </Surface>
  </div>;
}
