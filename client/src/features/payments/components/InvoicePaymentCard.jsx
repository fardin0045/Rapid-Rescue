import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, FileText, LoaderCircle, ShieldCheck, Wallet } from 'lucide-react';
import { api } from '../../../services/api';
import { formatPaisa } from '../../../components/dashboard/FareEstimate';
import { StatePill, Surface } from '../../../components/dashboard/Primitives';

export default function InvoicePaymentCard({ invoice, onUpdated }) {
  const [method, setMethod] = useState('CASH');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [options, setOptions] = useState(null);
  useEffect(() => {
    let active = true;
    api('/payments/options').then(result => { if (active) setOptions(result); }).catch(() => { if (active) setOptions(null); });
    return () => { active = false; };
  }, []);
  if (!invoice) return null;

  async function payCash() {
    setBusy(true); setError(''); setMessage('');
    try {
      await api(`/invoices/${invoice._id}/cash`, { method: 'POST' });
      setMessage('Cash selected. Please pay the driver directly and ask them to confirm collection in their trip history.');
      await onUpdated?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function payOnline(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const result = await api(`/invoices/${invoice._id}/online`, { method: 'POST', body: { phone } });
      if (result.gatewayUrl) window.location.assign(result.gatewayUrl);
      else setError('The payment gateway did not return a checkout link.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const ready = invoice.invoiceStatus === 'ISSUED' && Number.isSafeInteger(invoice.finalTotalPaisa) && invoice.finalTotalPaisa > 0;
  const paid = invoice.paymentStatus === 'PAID';
  return <Surface className="!border-[#CFE5D5] !bg-gradient-to-br !from-[#F4FAF5] !to-white">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-[#E4F4E9] text-[#087967]"><FileText size={21}/></span><div><p className="!mb-1 text-[11px] font-extrabold uppercase tracking-[.13em] text-[#6D8677]">Final trip invoice</p><h2 className="!mb-0 !text-lg !font-extrabold !text-[#173A31]">{invoice.invoiceNumber}</h2></div></div>
      <StatePill value={paid ? 'PAID' : invoice.paymentStatus === 'PENDING' ? 'PAYMENT PENDING' : invoice.invoiceStatus === 'NEEDS_REVIEW' ? 'NEEDS REVIEW' : invoice.paymentStatus}/>
    </div>

    {!ready ? <div className="mt-4 rounded-xl border border-[#F0E2C5] bg-[#FFFAED] p-4 text-sm leading-relaxed text-[#775E31]">The trip is complete, but a final fare could not be generated automatically. An administrator must review and issue the invoice before payment can be made.</div> : <>
      <div className="mt-5 rounded-2xl bg-white p-4 ring-1 ring-[#E1ECE3]"><p className="!mb-1 text-xs font-bold uppercase tracking-wide text-[#728579]">Total payable</p><p className="!mb-0 text-3xl font-extrabold tracking-tight text-[#145B45]">{formatPaisa(invoice.finalTotalPaisa)}</p>{invoice.destinationName && <p className="!mb-0 !mt-1 text-xs text-[#809187]">Destination: {invoice.destinationName}</p>}</div>
      <div className="mt-4 space-y-2 border-b border-[#DFEAE1] pb-4">{(invoice.lineItems || []).map(item => <div key={item.code} className="flex justify-between gap-3 text-sm text-[#63776A]"><span>{item.description}</span><b className="shrink-0 text-[#2D5141]">{formatPaisa(item.totalAmountPaisa)}</b></div>)}</div>
      {invoice.distanceMeters != null && <p className="!mb-0 !mt-3 text-xs text-[#819187]">Fare based on the accepted platform quote · {(invoice.distanceMeters / 1000).toFixed(1)} km {invoice.distanceSource === 'straight_line' ? 'approximate route' : 'road route'}. The final invoice uses the accepted route quote. Waiting is included only when a platform waiting rate was configured and recorded; tolls and taxes are excluded.</p>}

      {paid ? <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#CDE8D8] bg-[#EAF8EF] p-4 text-sm font-semibold text-[#126344]"><CheckCircle2 size={20}/>Payment received. Thank you.</div>
      : invoice.paymentMethod === 'CASH' && invoice.paymentStatus === 'PENDING' ? <div className="mt-4 rounded-xl border border-[#F0E2C5] bg-[#FFFAED] p-4 text-sm leading-relaxed text-[#775E31]"><Banknote className="mb-2" size={20}/>Cash payment selected. Pay {formatPaisa(invoice.finalTotalPaisa)} directly to the driver. The driver must confirm collection before this invoice is marked paid.</div>
      : invoice.paymentMethod === 'SSLCOMMERZ' && invoice.paymentStatus === 'PENDING' ? <div className="mt-4 rounded-xl border border-[#D8E8F3] bg-[#F1F8FC] p-4 text-sm leading-relaxed text-[#3C6074]">Online payment is awaiting gateway confirmation. This page will update when the payment result is verified.</div>
      : <div className="mt-5 space-y-3">
        <p className="!mb-1 text-sm font-extrabold text-[#254B3D]">Choose how to pay</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => setMethod('CASH')} className={`flex min-h-[68px] items-center gap-3 rounded-xl border p-3 text-left ${method === 'CASH' ? 'border-[#0B806A] bg-[#EFF8F2]' : 'border-[#DCE8DF] bg-white'}`}><Banknote className="text-[#0B806A]" size={22}/><span><b className="block text-sm text-[#254B3D]">Cash to driver</b><small className="text-xs text-[#7A8C80]">Pay after the trip</small></span></button>
          <button type="button" onClick={() => setMethod('SSLCOMMERZ')} className={`flex min-h-[68px] items-center gap-3 rounded-xl border p-3 text-left ${method === 'SSLCOMMERZ' ? 'border-[#0B806A] bg-[#EFF8F2]' : 'border-[#DCE8DF] bg-white'}`}><CreditCard className="text-[#0B806A]" size={22}/><span><b className="block text-sm text-[#254B3D]">Online payment</b><small className="text-xs text-[#7A8C80]">SSLCommerz {options?.online?.environment === 'live' ? 'live checkout' : 'sandbox (test payment)'}</small></span></button>
        </div>
        {method === 'CASH' ? <button type="button" className="!inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#0B7461] bg-[#0B7461] px-4 py-3 text-sm font-bold text-white hover:bg-[#095947] disabled:opacity-50" onClick={payCash} disabled={busy}>{busy ? <LoaderCircle className="animate-spin" size={17}/> : <Wallet size={17}/>}Confirm cash payment method</button>
        : <form onSubmit={payOnline} className="space-y-3 rounded-xl border border-[#DDE9E0] bg-white p-4">
          {options?.online && <div role="status" className={`rounded-xl border p-3 text-sm ${options.online.available ? 'border-green-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
            <b>{options.online.environment === 'sandbox' ? 'SSLCommerz Sandbox — test payment' : 'SSLCommerz online payment'}</b><br/>
            {options.online.message}
          </div>}<label className="block text-sm font-semibold text-[#526B5F]">Mobile number for gateway receipt<input className="mt-1 min-h-11 w-full rounded-xl border border-[#D9E4DC] bg-white px-3.5 py-2.5 text-sm text-[#193A34]" value={phone} onChange={e => setPhone(e.target.value)} placeholder="01XXXXXXXXX" required minLength={10} maxLength={15}/></label><button className="!inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#0B7461] bg-[#0B7461] px-4 py-3 text-sm font-bold text-white hover:bg-[#095947] disabled:opacity-50" disabled={busy || options?.online?.available === false}>{busy ? <LoaderCircle className="animate-spin" size={17}/> : <CreditCard size={17}/>}Continue to secure payment</button></form>}
      </div>}
    </>}
    {error && <p role="alert" className="!mb-0 !mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="!mb-0 !mt-3 rounded-xl border border-[#CDE8D8] bg-[#EAF8EF] p-3 text-sm text-[#126344]">{message}</p>}
    <p className="!mb-0 !mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#819187]"><ShieldCheck size={15} className="shrink-0"/>Never share card PINs or one-time passwords with a driver or RapidRescue staff. Gateway credentials are stored only on the server.</p>
  </Surface>;
}
