import { useCallback, useEffect, useMemo, useState } from 'react';
import { Wallet, RefreshCw } from 'lucide-react';
import { api } from '../../../services/api';
import { Surface, SurfaceHeader, Feedback, fieldClass, primaryButton, outlineButton } from '../../../components/dashboard/Primitives';

const taka = n => `৳${Number(n || 0).toLocaleString('en-BD')}`;
const currentMonth = () => { const parts = new Intl.DateTimeFormat('en-US', {timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit'}).formatToParts(new Date());return `${parts.find(p=>p.type==='year').value}-${parts.find(p=>p.type==='month').value}`; }; 
export default function ProviderPayroll() {
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState({ drivers: [], payrolls: [] });
  const [amounts, setAmounts] = useState({});
  const [pay, setPay] = useState({});
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setLoading(true); try { setData(await api(`/providers/me/payroll?month=${month}`)); setError(''); } catch (e) { setError(e.message); } finally { setLoading(false); } }, [month]);
  useEffect(() => { load(); }, [load]);
  const byDriver = useMemo(() => new Map(data.payrolls.map(p => [p.driverId, p])), [data.payrolls]);
  async function request(path, options, success) {
    if (working) return;
    setWorking(true); setError(''); setMessage('');
    try { await api(path, options); setMessage(success); await load(); }
    catch (e) { setError(e.message); }
    finally { setWorking(false); }
  }
  return <div className="space-y-5">
    <Surface>
      <SurfaceHeader icon={Wallet} title="Monthly driver payroll" subtitle="Provider-managed fixed salaries. Recording a payment does not transfer funds." action={<button type="button" className={outlineButton} onClick={load}><RefreshCw size={16}/>Refresh</button>}/>
      <label className="block max-w-xs text-sm font-semibold text-[#315947]">Salary month
        <input className={`${fieldClass} !mt-2`} type="month" value={month} max={currentMonth()} onChange={e => setMonth(e.target.value)}/>
      </label>
      <p className="mt-2 text-xs text-[#6B8274]">Generate a month to lock in its salary. Later salary changes will not alter existing monthly records. Partial payments are supported.</p>
    </Surface>
    <Feedback error={error} success={message} onRetry={load}/>
    {loading ? <Surface>Loading payroll…</Surface> : !data.drivers.length ? <Surface>No drivers registered yet.</Surface> :
    <div className="grid gap-4 lg:grid-cols-2">{data.drivers.map(d => {
      const record = byDriver.get(d._id);
      const form = pay[d._id] || { amountTaka: '', method: 'cash', reference: '' };
      return <Surface key={d._id}>
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="!mb-0 font-bold text-[#214B3B]">{d.name}</h3><p className="!m-0 text-xs text-[#728579]">Monthly salary: {taka(d.monthlySalaryTaka)}</p></div><span className="rounded-lg bg-[#F0F6F0] px-3 py-2 text-sm font-bold text-[#235443]">{record ? `Due ${taka(record.dueTaka)}` : 'Not generated'}</span></div>
        {record && <div className="mt-3 flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-xs font-semibold">Salary for future months (BDT)<input type="number" min="0" max="10000000" step="1" className={`${fieldClass} !mt-1`} value={amounts[d._id] ?? d.monthlySalaryTaka ?? 0} onChange={e=>setAmounts(a=>({...a,[d._id]:e.target.value}))}/></label><button className={outlineButton} type="button" disabled={working} onClick={()=>request(`/providers/me/drivers/${d._id}/salary`,{method:'PATCH',body:{monthlySalaryTaka:Number(amounts[d._id] ?? d.monthlySalaryTaka)}},'Future salary setting saved.')}>Save new rate</button></div>}
        {!record ? <div className="mt-4 space-y-3">
          <label className="block text-xs font-semibold">Set salary (BDT)
            <div className="mt-1 flex gap-2"><input className={fieldClass} type="number" min="0" step="1" value={amounts[d._id] ?? d.monthlySalaryTaka ?? 0} onChange={e=>setAmounts(a=>({...a,[d._id]:e.target.value}))}/>
              <button type="button" className={outlineButton} disabled={working} onClick={()=>request(`/providers/me/drivers/${d._id}/salary`,{method:'PATCH',body:{monthlySalaryTaka:Number(amounts[d._id] ?? d.monthlySalaryTaka)}},'Salary setting saved.')}>Save</button></div>
          </label>
          <button type="button" className={primaryButton} disabled={working || !d.monthlySalaryTaka} onClick={()=>request(`/providers/me/drivers/${d._id}/payroll`,{method:'POST',body:{month}},'Payroll created.')}>Generate payroll for {month}</button>
          {!d.monthlySalaryTaka && <p className="text-xs text-amber-800">Set and save a salary above zero first.</p>}
        </div> : <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 text-sm"><div>Salary<b className="block">{taka(record.salaryTaka)}</b></div><div>Recorded paid<b className="block">{taka(record.paidTaka)}</b></div><div>Remaining<b className="block">{taka(record.dueTaka)}</b></div></div>
          {record.payments.map(payment => <div key={payment._id} className="rounded-lg bg-[#F4F8F4] p-2 text-xs text-[#365D4D]">{taka(payment.amountTaka)} · {payment.method} · {payment.confirmation}{payment.reference && ` · ${payment.reference}`}{payment.disputeReason && <p className="!m-0 text-red-700">Issue: {payment.disputeReason}</p>}</div>)}
          {record.dueTaka > 0 && <form className="space-y-2 border-t border-[#DAE5DA] pt-3" onSubmit={e=>{e.preventDefault();request(`/providers/me/drivers/${d._id}/payroll/${month}/payments`,{method:'POST',body:{amountTaka:Number(form.amountTaka),method:form.method,reference:form.reference}},'Salary payment recorded; awaiting driver confirmation.');}}>
            <p className="!m-0 text-xs font-bold">Record payment made outside RapidRescue</p>
            <input className={fieldClass} type="number" min="1" max={record.dueTaka} step="1" required placeholder="Amount in Taka" value={form.amountTaka} onChange={e=>setPay(s=>({...s,[d._id]:{...form,amountTaka:e.target.value}}))}/>
            <select className={fieldClass} value={form.method} onChange={e=>setPay(s=>({...s,[d._id]:{...form,method:e.target.value}}))}><option value="cash">Cash</option><option value="bkash">bKash</option><option value="bank">Bank transfer</option></select>
            <input className={fieldClass} placeholder={form.method==='cash'?'Optional receipt reference':'Transaction reference (required)'} required={form.method!=='cash'} maxLength={120} value={form.reference} onChange={e=>setPay(s=>({...s,[d._id]:{...form,reference:e.target.value}}))}/>
            <button className={primaryButton} disabled={working} type="submit">Record salary payment</button>
          </form>}
        </div>}
      </Surface>;
    })}</div>}
  </div>;
}
