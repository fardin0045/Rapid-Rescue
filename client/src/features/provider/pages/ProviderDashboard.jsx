import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, Clock3, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { api } from '../../../services/api';
import WorkspaceShell from '../../../components/layout/WorkspaceShell';
import { Feedback, StatePill, Surface, WorkTitle, outlineButton } from '../../../components/dashboard/Primitives';
import AmbulanceManager from '../components/AmbulanceManager';
import DriverManager from '../components/DriverManager';
import ProviderOverview from '../components/ProviderOverview';
import ProviderTrips from '../components/ProviderTrips';
import ProviderSettings from '../components/ProviderSettings';
import ProviderFinance from '../components/ProviderFinance';
import ProviderPayroll from '../components/ProviderPayroll';

const pages = {
  overview: ['Your fleet at a glance', 'See how many ambulances and drivers are ready to respond.'],
  ambulances: ['Manage ambulances', 'Register vehicles and keep their readiness up to date.'],
  drivers: ['Manage drivers', 'Register new drivers and assign them to ambulances.'],
  dispatches: ['Response history', 'Review your fleet’s emergency responses.'],
  payroll: ['Driver payroll', 'Manage fixed monthly salaries and record provider-paid wages.'],
  finance: ['Financial overview', 'Review paid invoices, provider earnings and settlement balances.'],
  profile: ['Service profile', 'Keep your organization contact details up to date.'],
};
export default function ProviderDashboard({ user, onLogout }) {
  const [params] = useSearchParams();
  const tab = Object.hasOwn(pages, params.get('tab')) ? params.get('tab') : 'overview';
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true); setError('');
    try { setProvider(await api('/providers/me')); } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  const approved = provider?.status === 'approved';
  return <WorkspaceShell role="provider" user={user} activeTab={tab} onLogout={onLogout}>
    <WorkTitle eyebrow="AMBULANCE PROVIDER" title={pages[tab][0]} subtitle={pages[tab][1]}
      tag={provider && <StatePill value={provider.status}/>}
      action={<button type="button" className={outlineButton} disabled={loading} onClick={reload}><RefreshCw size={16}/>Refresh</button>}/>
    <div className="mb-5"><Feedback error={error} onRetry={reload}/></div>
    {loading ? <Surface><p className="!mb-0 text-sm text-[#728678]" role="status">Loading your service account…</p></Surface>
    : provider && !approved ? <Surface className="mx-auto max-w-[690px] !p-6 sm:!p-8">
      <span className={`mb-5 grid size-16 place-items-center rounded-[22px] ${provider.status === 'pending' ? 'bg-[#FFF5E0] text-[#A27A38]' : 'bg-red-50 text-[#B72C39]'}`}>
        {provider.status === 'pending' ? <Clock3 size={30}/> : <ShieldAlert size={30}/>}</span>
      <StatePill value={provider.status}/>
      <h2 className="!mt-4 !mb-2 !text-2xl !font-extrabold !text-[#1D4338]">{provider.status === 'pending' ? 'Your service is under review' : 'Your service account needs attention'}</h2>
      <p className="!mb-5 !text-sm !leading-relaxed !text-[#6C8073]">{provider.status === 'pending'
        ? 'We’re reviewing your registration. Once approved, you can add vehicles and drivers.'
        : 'Please contact the platform team. Fleet management is unavailable while suspended.'}</p>
      <div className="mb-5 grid gap-3 rounded-xl bg-[#F7FAF6] p-4 text-sm sm:grid-cols-2"><div><span className="text-xs text-[#7D9083]">Service name</span><b className="mt-1 block text-[#254B3D]">{provider.name}</b></div>
        <div><span className="text-xs text-[#7D9083]">Registered email</span><b className="mt-1 block break-words text-[#254B3D]">{user.email}</b></div></div>
      <button className={outlineButton} onClick={reload} type="button"><RefreshCw size={16}/>Check approval status</button>
    </Surface>
    : approved && <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-2xl border border-[#D7EBDB] bg-[#EDF8EF] p-3.5 sm:p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#0B7B5B]"><ShieldCheck size={21}/></span>
        <div className="min-w-0"><b className="block truncate text-sm text-[#194E3F]">{provider.name}</b>
          <p className="!mb-0 !text-xs !text-[#658575]">Approved service · Manage vehicles, drivers, responses and finances</p></div>
      </div>
      {tab === 'overview' && <ProviderOverview/>}
      {tab === 'ambulances' && <AmbulanceManager/>}
      {tab === 'drivers' && <DriverManager/>}
      {tab === 'dispatches' && <ProviderTrips/>}
      {tab === 'finance' && <ProviderFinance providerName={provider.name}/>}
      {tab === 'payroll' && <ProviderPayroll/>}
      {tab === 'profile' && <ProviderSettings provider={provider} onSaved={setProvider}/>}
    </div>}
  </WorkspaceShell>;
}
