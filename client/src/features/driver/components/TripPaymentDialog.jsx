import { useEffect, useRef, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, HeartPulse, LoaderCircle, ReceiptText, ShieldCheck, X } from 'lucide-react';
import { api } from '../../../services/api';
import { formatPaisa } from '../../../components/dashboard/FareEstimate';

const choiceOptions = [
  {
    value: 'cash', icon: Banknote, title: 'Cash received',
    description: 'I physically collected the full final fare from the patient.',
  },
  {
    value: 'online', icon: CreditCard, title: 'Online / bKash / cards',
    description: 'Ask the patient to pay through SSLCommerz on the Reporter screen.',
  },
  {
    value: 'later', icon: ReceiptText, title: 'Payment not received',
    description: 'Leave the invoice unpaid. Payment can be completed later.',
  },
];

/**
 * Stage 1: completing an emergency is independent of collecting money.
 * Stage 2: driver may confirm physical cash only; gateway payment is never manually marked paid.
 */
export default function TripPaymentDialog({
  trip, initialStage = 'complete', onClose, onComplete, onUpdated,
}) {
  const [stage, setStage] = useState(initialStage);
  const [invoice, setInvoice] = useState(trip?.invoice || null);
  const [choice, setChoice] = useState('later');
  const [safeHandover, setSafeHandover] = useState(false);
  const [cashAcknowledged, setCashAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    function onEsc(event) { if (event.key === 'Escape' && !busy) onClose(); }
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [busy, onClose]);

  async function loadInvoice() {
    const assignments = await api('/drivers/me/assignments');
    const latest = assignments.find(item => String(item._id) === String(trip._id));
    if (!latest) throw new Error('Trip history could not be loaded. Refresh your dashboard.');
    setInvoice(latest.invoice || null);
    return latest.invoice || null;
  }

  async function completeTrip() {
    setBusy(true); setError('');
    try {
      const result = await onComplete(trip._id, 'COMPLETED');
      if (result?.ok === false) throw new Error(result.error || 'Could not complete the trip.');
      const invoiceResult = await loadInvoice();
      setStage('payment');
      if (!invoiceResult) setError('The trip was completed but the final invoice is not available yet. Check Trip History and retry later.');
    } catch (err) {
      setError(err.message || 'Could not complete the trip. Check the trip history before retrying.');
    } finally { setBusy(false); }
  }

  async function handlePayment() {
    if (choice !== 'cash') { onClose(); return; }
    if (!cashAcknowledged || !invoice?.finalTotalPaisa) return;
    setBusy(true); setError('');
    try {
      await api(`/drivers/me/assignments/${trip._id}/cash-collected`, {
        method: 'POST',
        body: { amountPaisa: invoice.finalTotalPaisa, acknowledged: true },
      });
      await onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Cash collection could not be confirmed. You can retry from Trip History.');
      await loadInvoice().catch(() => {});
    } finally { setBusy(false); }
  }

  const paid = invoice?.paymentStatus === 'PAID';
  const validInvoice = invoice?.invoiceStatus === 'ISSUED'
    && Number.isSafeInteger(invoice?.finalTotalPaisa) && invoice.finalTotalPaisa > 0;
  const onlinePending = invoice?.paymentStatus === 'PENDING' && invoice?.paymentMethod === 'SSLCOMMERZ';
  const allowedCash = validInvoice && !onlinePending && !paid;

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-[#08271F]/70 px-3 py-5 backdrop-blur-[3px]"
      role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div className="w-full max-w-[560px] max-h-[94vh] overflow-y-auto rounded-[24px] border border-[#DCE8DE] bg-white p-5 shadow-2xl sm:p-7"
        role="dialog" aria-modal="true" aria-labelledby="rr-payment-modal-title">
        <div className="flex items-start justify-between gap-3">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#086B55]">
            {stage === 'complete' ? <HeartPulse size={25}/> : <ReceiptText size={24}/>}
          </span>
          <button type="button" ref={cancelRef} aria-label="Close payment dialog" onClick={onClose} disabled={busy}
            className="!grid !size-10 !place-items-center !rounded-xl !border !border-[#E3EAE3] !bg-white !p-0 !text-[#416154]"><X size={19}/></button>
        </div>
        <p className="!mb-1 !mt-4 text-[11px] font-extrabold tracking-[.12em] text-[#B28A45]">
          {stage === 'complete' ? 'STEP 1 / COMPLETE JOURNEY' : 'STEP 2 / PAYMENT CONFIRMATION'}
        </p>
        <h2 id="rr-payment-modal-title" className="!mb-2 !text-2xl !font-extrabold !text-[#153C30]">
          {stage === 'complete' ? 'Confirm trip completion' : paid ? 'Payment already confirmed' : 'How was this trip paid?'}
        </h2>
        {stage === 'complete' ? <>
          <p className="!text-sm !leading-6 !text-[#5C7467]">Before completing the emergency, confirm that the patient has reached the selected hospital safely. The final invoice will be generated next. Payment never holds up emergency assistance.</p>
          <div className="rounded-xl bg-[#F4F8F3] p-4 text-sm text-[#37594B]">
            <div className="flex justify-between gap-2"><span>Destination</span><b>{trip?.hospital?.name || 'Selected hospital'}</b></div>
            <div className="mt-2 flex justify-between gap-2"><span>Previous fare estimate</span><b>{trip?.fareQuote?.estimatedTotalPaisa != null ? formatPaisa(trip.fareQuote.estimatedTotalPaisa) : 'Unavailable'}</b></div>
            <p className="!mb-0 !mt-2 text-xs text-[#74897A]">The final invoice amount may differ from the earlier estimate.</p>
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#D7E7DC] p-4 text-sm font-semibold text-[#274E3D]">
            <input type="checkbox" checked={safeHandover} onChange={e => setSafeHandover(e.target.checked)} className="mt-0.5 size-5 accent-[#08735B]"/>
            I confirm the patient has been handed over at the destination.
          </label>
          <button type="button" disabled={busy || !safeHandover} onClick={completeTrip}
            className="!mt-4 !flex !min-h-12 !w-full !items-center !justify-center !gap-2 !rounded-xl !border-0 !bg-[#08735B] !px-4 !py-3 !font-bold !text-white disabled:!opacity-50">
            {busy && <LoaderCircle size={18} className="animate-spin"/>} Complete trip & review final invoice
          </button>
        </> : <>
          {validInvoice && <div className="mt-4 rounded-2xl border border-[#D5E7D8] bg-[#F1F9F3] p-4">
            <p className="!mb-1 text-xs font-bold uppercase tracking-wider text-[#6C8272]">Final fare · {invoice.invoiceNumber}</p>
            <p className="!mb-0 text-3xl font-extrabold text-[#075B46]">{formatPaisa(invoice.finalTotalPaisa)}</p>
            <p className="!mb-0 !mt-1 text-xs text-[#789083]">Only confirm cash after physically receiving this exact amount.</p>
          </div>}
          {!validInvoice && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            The final invoice is not ready for collection. This may require Admin review. Leave payment pending; don't collect an unconfirmed fare.
          </div>}
          {paid ? <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800"><CheckCircle2 size={20}/>This invoice is already marked paid.</div>
          : onlinePending ? <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
            SSLCommerz checkout is pending. Do not collect or confirm cash while an online payment may be processing. The gateway will verify payment automatically.
          </div>
          : validInvoice && <div className="mt-4 space-y-2" role="radiogroup" aria-label="How will the trip be paid?">
            {choiceOptions.map(opt => <label key={opt.value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 ${choice === opt.value ? 'border-[#0A8063] bg-[#F1FAF5]' : 'border-[#DAE5DD] bg-white'}`}>
              <input type="radio" name="driver-payment-choice" value={opt.value} checked={choice === opt.value} onChange={() => { setChoice(opt.value); setCashAcknowledged(false); }} className="mt-1 size-4 accent-[#08735B]"/>
              <opt.icon size={19} className="mt-0.5 shrink-0 text-[#0D795F]"/>
              <span><b className="block text-sm text-[#224A3B]">{opt.title}</b><span className="mt-0.5 block text-xs leading-5 text-[#6E8275]">{opt.description}</span></span>
            </label>)}
          </div>}
          {choice === 'cash' && allowedCash && <label className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
            <input type="checkbox" checked={cashAcknowledged} onChange={event => setCashAcknowledged(event.target.checked)} className="mt-0.5 size-5 accent-[#0A8065]"/>
            I have physically received {formatPaisa(invoice.finalTotalPaisa)} in cash and will issue the receipt.
          </label>}
          {choice === 'online' && !paid && !onlinePending && validInvoice && <p className="!mb-0 !mt-3 rounded-xl bg-blue-50 p-3 text-xs leading-relaxed text-blue-900">
            Ask the Reporter to open the completed trip invoice and select Online payment. For the supervisor demonstration, use SSLCommerz Sandbox. bKash or card transactions must be verified by the gateway—not by the driver.
          </p>}
          {validInvoice && !paid && !onlinePending && <button type="button" onClick={handlePayment}
            disabled={busy || (choice === 'cash' && !cashAcknowledged)}
            className="!mt-4 !flex !min-h-12 !w-full !items-center !justify-center !gap-2 !rounded-xl !border-0 !bg-[#08735B] !px-4 !py-3 !font-bold !text-white disabled:!opacity-50">
            {busy && <LoaderCircle size={17} className="animate-spin"/>}
            {choice === 'cash' ? 'Confirm cash received' : choice === 'online' ? 'Done — waiting for online payment' : 'Finish — payment remains pending'}
          </button>}
          {(paid || !validInvoice || onlinePending) && <button type="button" className="!mt-4 !w-full !rounded-xl !border !border-[#D4E3D6] !bg-white !p-3 !font-bold !text-[#235343]" onClick={onClose}>Close</button>}
          <p className="!mb-0 !mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#778B80]"><ShieldCheck size={16} className="shrink-0"/> Payment status is saved in MongoDB. SSLCommerz sandbox transactions are for testing only; they do not transfer real money.</p>
        </>}
        {error && <div role="alert" className="!mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      </div>
    </div>
  );
}
