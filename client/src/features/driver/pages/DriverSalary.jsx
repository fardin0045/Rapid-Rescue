import { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { api } from '../../../services/api';
import { Surface, SurfaceHeader, Feedback, primaryButton, outlineButton } from '../../../components/dashboard/Primitives';
const taka = n => `৳${Number(n || 0).toLocaleString('en-BD')}`;
export default function DriverSalary() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = useCallback(async () => { try { setData(await api('/drivers/me/payroll')); setError(''); } catch(e) {setError(e.message);} }, []);
  useEffect(()=>{load();},[load]);
  async function update(row,payment,confirmation) {
    if (busy) return;
    setBusy(true);setError('');setMessage('');
    try {await api(`/drivers/me/payroll/${row._id}/payments/${payment._id}`,{method:'PATCH',body:{confirmation,reason:reason[payment._id]||''}});setMessage(confirmation==='confirmed'?'Receipt confirmed.':'Payment marked as disputed. Contact your provider.');await load();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <div className="space-y-5">
    <Surface><SurfaceHeader icon={Wallet} title="My monthly salary" subtitle="Salary is set and paid by your ambulance provider; RapidRescue tracks the records."/>
      <h2 className="!mb-1 !text-3xl !font-extrabold text-[#184D3C]">{taka(data?.monthlySalaryTaka)}</h2><p className="!m-0 text-sm text-[#76877A]">Current agreed monthly salary (BDT)</p></Surface>
    <Feedback error={error} success={message} onRetry={load}/>
    {!data ? <Surface>Loading salary records…</Surface> : !data.payrolls.length ? <Surface>No salary periods recorded yet. Contact your provider to generate payroll.</Surface> : data.payrolls.map(row=><Surface key={row._id}>
      <div className="flex flex-wrap justify-between gap-2"><h3 className="!m-0 text-lg font-bold text-[#214C3B]">{row.month}</h3><b className="text-[#146A4F]">Outstanding: {taka(row.dueTaka)}</b></div>
      <p className="mt-2 text-sm">Monthly salary: {taka(row.salaryTaka)} · Recorded payments: {taka(row.paidTaka)}</p>
      {row.payments.map(payment=><div key={payment._id} className="mt-3 space-y-2 rounded-xl border border-[#E2EAE3] p-3">
        <p className="!m-0 font-semibold">{taka(payment.amountTaka)} · {payment.method} · {payment.confirmation}</p>
        <p className="!m-0 text-xs text-[#6D8174]">{new Date(payment.paidAt).toLocaleDateString()} {payment.reference && `· ${payment.reference}`}</p>
        {payment.disputeReason && <p className="!m-0 text-xs text-red-700">Issue: {payment.disputeReason}</p>}
        {payment.confirmation==='pending' && <div className="space-y-2"><p className="!m-0 text-xs">Only confirm after receiving the money.</p>
          <button className={primaryButton} type="button" disabled={busy} onClick={()=>update(row,payment,'confirmed')}>Confirm received</button>
          <input aria-label="Reason for payment dispute" placeholder="If unpaid, explain the issue (minimum 5 characters)" className="w-full rounded-lg border p-2 text-sm" maxLength={300} value={reason[payment._id]||''} onChange={e=>setReason(s=>({...s,[payment._id]:e.target.value}))}/>
          <button className={outlineButton} type="button" disabled={busy || (reason[payment._id]||'').trim().length<5} onClick={()=>update(row,payment,'disputed')}>Report not received</button>
        </div>}
      </div>)}
    </Surface>)}
  </div>;
}
