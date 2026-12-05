import { useEffect, useState } from 'react';
import {
  ArrowRight, Banknote, Check, CheckCircle2, CreditCard, FileText,
  Info, LoaderCircle, LockKeyhole, ReceiptText, ShieldCheck, Wallet,
} from 'lucide-react';
import { api } from '../../../services/api';
import { formatTaka } from '../../../utils/money';

const primaryButton = '!flex !min-h-12 !w-full !items-center !justify-center !gap-2 !rounded-xl !border-0 !bg-[#0A7159] !px-5 !py-3 !text-sm !font-extrabold !text-white hover:!bg-[#075440] disabled:!opacity-50';

/** Displays the server-issued invoice. Does not mark gateway payments paid locally. */
export default function InvoicePaymentCard({ invoice, onUpdated }) {
  const [method, setMethod] = useState('CASH');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [options, setOptions] = useState(null);

  useEffect(() => {
    let active = true;
    api('/payments/options').then(result => { if (active) setOptions(result); })
      .catch(() => { if (active) setOptions(null); });
    return () => { active = false; };
  }, []);
  if (!invoice) return null;

  async function chooseCash() {
    setBusy(true); setError(''); setMessage('');
    try {
      await api(`/invoices/${invoice._id}/cash`, { method: 'POST' });
      setMessage('Cash selected. Pay the driver directly and ask them to confirm collection.');
      await onUpdated?.();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function payOnline(event) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const result = await api(`/invoices/${invoice._id}/online`, { method: 'POST', body: { phone } });
      if (result.gatewayUrl) window.location.assign(result.gatewayUrl);
      else setError('The payment gateway did not return a checkout URL.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  const ready = invoice.invoiceStatus === 'ISSUED' && Number.isSafeInteger(invoice.finalTotalPaisa) && invoice.finalTotalPaisa > 0;
  const paid = invoice.paymentStatus === 'PAID';
  const cashPending = !paid && invoice.paymentStatus === 'PENDING' && invoice.paymentMethod === 'CASH';
  const onlinePending = !paid && invoice.paymentStatus === 'PENDING' && invoice.paymentMethod === 'SSLCOMMERZ';
  const status = !ready ? 'Needs review' : paid ? 'Paid' : cashPending ? 'Cash selected' : onlinePending ? 'Online pending' : 'Payment due';

  return <section className="overflow-hidden rounded-[24px] border border-[#D5E6DB] bg-white shadow-[0_12px_38px_rgba(18,55,43,.06)]" aria-label="Final ambulance invoice">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1ECE4] bg-[#F1F9F4] px-4 py-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[#DAF0E3] text-[#08735A]"><ReceiptText size={21}/></span>
        <div className="min-w-0"><p className="!mb-0 text-[11px] font-extrabold uppercase tracking-[.14em] text-[#648371]">Your final ambulance invoice</p>
          <h2 className="!mb-0 !mt-1 break-all text-base font-extrabold text-[#183D31]">{invoice.invoiceNumber || 'Final invoice'}</h2>
        </div>
      </div>
      <span className={`rounded-full border px-3 py-1.5 text-xs font-extrabold ${paid ? 'border-[#BEE5CE] bg-[#DCF5E6] text-[#06704C]' : ready ? 'border-[#F1DCA9] bg-[#FFF7E5] text-[#90651E]' : 'border-[#EACFC0] bg-[#FFF4ED] text-[#A65B32]'}`}>{status}</span>
    </header>

    {!ready ? <div className="m-4 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 sm:m-6"><Info size={21} className="mt-0.5 shrink-0"/>
      <span>The trip is complete, but the final fare needs administrator review. No payment is requested until the invoice is issued.</span></div>
    : <div className="grid gap-5 p-4 sm:p-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] 2xl:gap-6">
      <div className="min-w-0 space-y-4">
        <div className="rounded-2xl border border-[#CFE6D7] bg-gradient-to-br from-[#E8F7EE] to-[#F7FCF8] p-5">
          <p className="!mb-2 text-xs font-extrabold uppercase tracking-wider text-[#5C8570]">Total payable</p>
          <p className="!mb-0 !text-[36px] !font-extrabold !leading-none !tracking-tight !text-[#075940] sm:!text-[42px]">{formatTaka(invoice.finalTotalPaisa)}</p>
          {invoice.destinationName && <p className="!mb-0 !mt-3 !text-sm !text-[#597667]">To {invoice.destinationName}</p>}
        </div>
        <div className="rounded-2xl border border-[#E3EBE4] bg-white p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#244638]"><FileText size={17} className="text-[#0B755C]"/>Fare breakdown</div>
          <div className="space-y-3">
            {(invoice.lineItems || []).map((item, index) => <div key={`${item.code}-${index}`} className="flex items-start justify-between gap-4 text-sm">
              <span className="text-[#687E70]">{item.description}</span><b className="shrink-0 font-extrabold text-[#244B3C]">{formatTaka(item.totalAmountPaisa)}</b>
            </div>)}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[#E6EEE7] pt-3 text-sm font-extrabold text-[#173E2F]"><span>Total</span><span>{formatTaka(invoice.finalTotalPaisa)}</span></div>
        </div>
        <p className="!mb-0 !text-xs !leading-5 !text-[#788D7F]">{invoice.distanceMeters != null
          ? `Fare based on the accepted platform quote for ${(invoice.distanceMeters / 1000).toFixed(1)} km. ` : ''}
          Any additional tolls, taxes or waiting charges must be explicitly included in the issued invoice.
        </p>
      </div>

      <div className="min-w-0 space-y-4">
        {paid ? <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-[#CBE8D4] bg-[#F0FAF3] p-6 text-center">
          <span className="mb-4 grid size-16 place-items-center rounded-full bg-[#D7F2E2] text-[#0A7555]"><CheckCircle2 size={34}/></span>
          <h3 className="!mb-2 !text-xl !font-extrabold !text-[#19553C]">Payment received</h3>
          <p className="!mb-0 max-w-sm !text-sm !leading-6 !text-[#608272]">Thank you. The invoice has been marked as paid in RapidRescue.</p>
        </div>
        : cashPending ? <div className="flex h-full flex-col rounded-2xl border border-[#F0DDAE] bg-[#FFFBF0] p-5">
          <span className="mb-4 grid size-12 place-items-center rounded-xl bg-[#FFF0C7] text-[#9B7129]"><Banknote size={24}/></span>
          <h3 className="!mb-2 !text-lg !font-extrabold !text-[#735421]">Cash payment selected</h3>
          <p className="!mb-0 !text-sm !leading-6 !text-[#826C47]">Please pay {formatTaka(invoice.finalTotalPaisa)} directly to the driver. Your invoice will show Paid once the driver confirms receiving the cash.</p>
        </div>
        : onlinePending ? <div className="flex h-full flex-col rounded-2xl border border-[#CCE4F2] bg-[#F0F8FE] p-5">
          <span className="mb-4 grid size-12 place-items-center rounded-xl bg-[#DDEFFA] text-[#2F6E99]"><CreditCard size={24}/></span>
          <h3 className="!mb-2 !text-lg !font-extrabold !text-[#295E82]">Awaiting online verification</h3>
          <p className="!mb-0 !text-sm !leading-6 !text-[#52788F]">The payment gateway will verify this transaction. Do not make an additional cash payment while it is pending.</p>
        </div>
        : <>
          <div><h3 className="!mb-1 !text-lg !font-extrabold !text-[#173D30]">Choose payment method</h3>
            <p className="!mb-0 !text-sm !text-[#728879]">Payment is due after your emergency trip is complete.</p></div>
          <div className="grid gap-2.5" aria-label="Payment method options">
            {[{ value: 'CASH', icon: Banknote, title: 'Pay in cash', subtitle: 'Pay the driver directly' },
              { value: 'SSLCOMMERZ', icon: CreditCard, title: 'Pay online', subtitle: 'Secure SSLCommerz checkout' }].map(opt => {
                const Icon = opt.icon;
                return <button type="button" key={opt.value} onClick={() => setMethod(opt.value)} aria-pressed={method === opt.value}
                  className={`!flex !min-h-[74px] !w-full !items-center !justify-start !gap-3 !rounded-2xl !border-2 !p-3.5 !text-left !shadow-none ${method === opt.value ? '!border-[#0C8063] !bg-[#F1FAF5]' : '!border-[#E1EAE2] !bg-white hover:!bg-[#FAFDFB]'}`}>
                  <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${method === opt.value ? 'bg-[#DFF3E7] text-[#0A7559]' : 'bg-[#F1F5F1] text-[#6C8475]'}`}><Icon size={21}/></span>
                  <span className="min-w-0 flex-1"><b className="block text-sm text-[#214837]">{opt.title}</b><span className="mt-1 block text-xs text-[#758A7B]">{opt.subtitle}</span></span>
                  {method === opt.value && <Check size={19} className="shrink-0 text-[#0B755B]"/>}
                </button>;
              })}
          </div>
          {method === 'CASH' ? <button type="button" disabled={busy} onClick={chooseCash} className={primaryButton}>
            {busy ? <LoaderCircle size={17} className="animate-spin"/> : <Wallet size={18}/>} Select cash payment <ArrowRight size={17}/>
          </button> : <form onSubmit={payOnline} className="space-y-3 rounded-2xl border border-[#DFEBE2] bg-[#F9FCFA] p-4">
            <div className={`flex gap-2 rounded-xl border p-3 text-xs leading-5 ${options?.online?.available ? 'border-[#CEE7D5] bg-[#ECF8EF] text-[#20694A]' : 'border-[#F0DDAE] bg-[#FFF9E9] text-[#896528]'}`}>
              <Info size={17} className="mt-0.5 shrink-0"/><span>{options?.online?.message || 'Online checkout requires configured SSLCommerz credentials and a public HTTPS callback URL.'}</span>
            </div>
            <label className="!block !text-sm !font-semibold !text-[#416250]">Mobile number for payment receipt
              <input value={phone} onChange={event => setPhone(event.target.value)} required minLength={10} maxLength={15}
                placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel" type="tel"
                className="!mt-2 !min-h-12 !w-full !rounded-xl !border !border-[#CCDCCF] !bg-white !px-3.5 !py-2 !text-sm !text-[#173D32] focus:!border-[#0A7159]"/>
            </label>
            <button type="submit" disabled={busy || options?.online?.available === false} className={primaryButton}>
              {busy ? <LoaderCircle size={17} className="animate-spin"/> : <LockKeyhole size={18}/>} Continue to secure checkout <ArrowRight size={17}/>
            </button>
            <p className="!mb-0 text-center text-xs font-semibold text-[#688476]">{options?.online?.environment === 'live' ? 'Live payment gateway' : 'SSLCommerz sandbox · Test transactions only'}</p>
          </form>}
        </>}
      </div>
    </div>}
    {error && <p role="alert" className="!mx-4 !mb-0 !mt-0 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 sm:!mx-6">{error}</p>}
    {message && <p role="status" className="!mx-4 !mb-0 !mt-0 rounded-xl border border-[#C8E7D1] bg-emerald-50 p-3.5 text-sm text-[#12674B] sm:!mx-6">{message}</p>}
    <footer className="!flex !items-start !gap-2 !border-0 !border-t !border-[#E2ECE4] !bg-[#FAFCFA] !px-4 !py-4 sm:!px-6">
      <ShieldCheck size={16} className="mt-0.5 shrink-0 text-[#70947D]"/>
      <p className="!mb-0 !text-xs !leading-5 !text-[#758C7D]">Only the payment gateway verifies online payments. Never share card PINs or OTP codes with drivers or platform staff.</p>
    </footer>
  </section>;
}
