import { useState } from 'react';
import { Building2, Info, PhoneCall, Save, ShieldCheck } from 'lucide-react';
import { api } from '../../../services/api';
import { Feedback, StatePill, Surface, SurfaceHeader, fieldClass, primaryButton } from '../../../components/dashboard/Primitives';

export default function ProviderSettings({ provider, onSaved }) {
  const [form, setForm] = useState({ name: provider.name || '', district: provider.district || '', contact: provider.contact || '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      const updated = await api('/providers/me', { method: 'PATCH', body: form });
      onSaved(updated); setSuccess('Service profile updated successfully.');
    } catch (err) { setError(err.message); } finally { setSaving(false); }
  }
  return <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,.7fr)]">
    <Surface>
      <SurfaceHeader icon={Building2} title="Organization details" subtitle="Keep this information accurate so drivers know who they work with."/>
      <Feedback error={error} success={success}/>
      <form className="mt-4 space-y-5" onSubmit={submit}>
        <label className="block text-sm font-bold text-[#456456]">Service name
          <input className={`${fieldClass} !mt-2`} required minLength={2} maxLength={120} value={form.name} onChange={e => setForm(p => ({ ...p,name:e.target.value }))}/>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-bold text-[#456456]">Service district
            <input className={`${fieldClass} !mt-2`} required minLength={2} maxLength={80} value={form.district} placeholder="e.g. Tangail" onChange={e => setForm(p => ({ ...p,district:e.target.value }))}/>
          </label>
          <label className="block text-sm font-bold text-[#456456]">Contact phone
            <input className={`${fieldClass} !mt-2`} required minLength={7} maxLength={30} type="tel" value={form.contact} placeholder="01XXXXXXXXX" onChange={e => setForm(p => ({ ...p,contact:e.target.value }))}/>
          </label>
        </div>
        <button className={primaryButton} type="submit" disabled={saving}><Save size={17}/>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Surface>
    <aside className="space-y-5">
      <Surface>
        <SurfaceHeader icon={ShieldCheck} title="Account approval" subtitle="Your service's current approval status."/>
        <StatePill value={provider.status}/>
        <p className="!mt-3 !mb-0 !text-sm !leading-relaxed !text-[#73877A]">Only the platform administration team can update approval status. It cannot be changed from this page.</p>
      </Surface>
      <Surface className="!bg-[#FBFAF3]">
        <div className="flex items-start gap-3"><Info size={22} className="shrink-0 text-[#AA884B]"/>
          <div><h3 className="!mb-1 !text-base !font-bold !text-[#344E3B]">Keep your service ready</h3>
            <p className="!mb-0 !text-sm !leading-relaxed !text-[#71806C]">Review ambulance readiness and driver assignments regularly. Your team should only respond when it is safe and approved to do so.</p></div>
        </div>
      </Surface>
    </aside>
  </div>;
}
