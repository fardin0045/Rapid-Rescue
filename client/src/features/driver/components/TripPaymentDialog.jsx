import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight, Banknote, Check, CheckCircle2, CircleCheck,
  CreditCard, HeartHandshake, Info, LoaderCircle, LockKeyhole,
  ReceiptText, ShieldCheck, Wallet, X,
} from 'lucide-react';
import { api } from '../../../services/api';
import { formatTaka } from '../../../utils/money';

/**
 * Complete the medical journey first. Payment is a separate, optional follow-up.
 * A driver may attest to cash physically received, but may NEVER verify an
 * online transaction. SSLCommerz verification occurs only on the server.
 */
export default function TripPaymentDialog({
  trip,
  initialStage = 'complete',
  onClose,
  onComplete,
  onUpdated,
}) {
  const [stage, setStage] = useState(initialStage);
  const [invoice, setInvoice] = useState(trip?.invoice ?? null);
  const [paymentChoice, setPaymentChoice] = useState('later');
  const [handoverConfirmed, setHandoverConfirmed] = useState(false);
  const [cashConfirmed, setCashConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const closeButtonRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  function onDialogKeyDown(event) {
    if (event.key === 'Escape' && !busy) {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled])',
    ) ?? []).filter(element => element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function refreshInvoice() {
    const assignments = await api('/drivers/me/assignments');
    const current = Array.isArray(assignments)
      ? assignments.find(item => String(item._id) === String(trip._id))
      : null;
    if (!current) throw new Error('Could not load this trip. Open My Trips and refresh.');
    const nextInvoice = current.invoice ?? null;
    setInvoice(nextInvoice);
    return nextInvoice;
  }

  useEffect(() => {
    if (initialStage !== 'payment' || trip?.invoice) return;
    let alive = true;
    api('/drivers/me/assignments')
      .then(items => {
        if (!alive) return;
        const current = Array.isArray(items)
          ? items.find(item => String(item._id) === String(trip._id))
          : null;
        setInvoice(current?.invoice ?? null);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [initialStage, trip?._id, trip?.invoice]);

  async function confirmCompletion() {
    if (!handoverConfirmed || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await onComplete(trip._id, 'COMPLETED');
      if (result?.ok === false) throw new Error(result.error || 'Trip completion failed.');
      // The journey has now finished regardless of the invoice's readiness.
      setStage('payment');
      try {
        await refreshInvoice();
      } catch {
        setError('Trip completed successfully, but the invoice could not be loaded. Check My Trips for payment status.');
      }
    } catch (err) {
      setError(err.message || 'Could not complete this trip.');
    } finally {
      setBusy(false);
    }
  }

  async function finishPaymentStep() {
    if (busy) return;
    if (paymentChoice !== 'cash') {
      onClose();
      return;
    }
    if (!cashConfirmed || !Number.isSafeInteger(invoice?.finalTotalPaisa)) return;
    setBusy(true);
    setError('');
    try {
      await api(`/drivers/me/assignments/${trip._id}/cash-collected`, {
        method: 'POST',
        body: { amountPaisa: invoice.finalTotalPaisa, acknowledged: true },
      });
      await onUpdated?.();
      onClose();
    } catch (err) {
      setError(err.message || 'Could not confirm cash collection. Check My Trips.');
      await refreshInvoice().catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  const paid = invoice?.paymentStatus === 'PAID';
  const invoiceReady = invoice?.invoiceStatus === 'ISSUED'
    && Number.isSafeInteger(invoice?.finalTotalPaisa)
    && invoice.finalTotalPaisa > 0;
  const onlinePending = invoice?.paymentStatus === 'PENDING'
    && invoice?.paymentMethod === 'SSLCOMMERZ';
  const paymentUnavailable = paid || onlinePending || !invoiceReady;
  const amount = invoiceReady ? formatTaka(invoice.finalTotalPaisa) : 'Not yet available';
  const hospitalName = trip?.hospital?.name || invoice?.destinationName || 'Selected hospital';

  const primaryClass = '!inline-flex !w-full !min-h-[48px] !items-center !justify-center !gap-2 !rounded-xl !border-0 !bg-[#0E7057] !px-5 !py-3 !text-sm !font-bold !text-white !shadow-[0_7px_20px_rgba(10,91,69,.18)] transition-colors hover:!bg-[#09543F] disabled:!cursor-not-allowed disabled:!opacity-45 sm:!w-auto';
  const secondaryClass = '!inline-flex !w-full !min-h-[46px] !items-center !justify-center !gap-2 !rounded-xl !border !border-[#DBE7DF] !bg-white !px-5 !py-3 !text-sm !font-semibold !text-[#355849] hover:!bg-[#F4F9F5] disabled:!opacity-45 sm:!w-auto';
  const choices = [
    {
      value: 'cash', icon: Banknote, heading: 'Cash received',
      description: 'The patient has already handed you the cash.',
    },
    {
      value: 'online', icon: CreditCard, heading: 'Pay online',
      description: 'Patient will complete secure checkout in their app.',
    },
    {
      value: 'later', icon: Wallet, heading: 'Payment pending',
      description: 'No payment received yet. Record it later.',
    },
  ];

  return createPortal(
    <div
      className="!fixed !inset-0 !z-[9999] !flex !items-end !justify-center !bg-[#071B15]/70 !p-0 backdrop-blur-[4px] sm:!items-center sm:!p-5"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rr-trip-payment-title"
        aria-describedby="rr-trip-payment-description"
        onKeyDown={onDialogKeyDown}
        className="relative isolate flex max-h-[calc(100dvh-8px)] w-full flex-col overflow-hidden rounded-t-[28px] border border-[#D6E6DA] bg-[#F9FBF9] shadow-[0_30px_100px_rgba(4,25,17,.36)] sm:max-h-[min(88dvh,800px)] sm:max-w-[680px] sm:rounded-[28px]"
      >
        {/* Header stays visible while long payment details scroll on small screens. */}
        <header className="relative shrink-0 overflow-hidden bg-[#103F31] px-5 pb-5 pt-5 text-white sm:px-7 sm:pb-6 sm:pt-6">
          <div className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full border border-[#D6BC71]/20 bg-[#D8BC77]/[.08]" />
          <div className="pointer-events-none absolute right-12 top-8 size-20 rounded-full border border-[#D6BC71]/15" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3.5">
              <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#D6BC71]/35 bg-white/10 text-[#F3D69B]">
                {stage === 'complete' ? <HeartHandshake size={24} /> : <ReceiptText size={24} />}
              </div>
              <div className="min-w-0">
                <p className="!mb-1 !text-[10px] !font-bold !uppercase !tracking-[.18em] !text-[#F2D18D]">
                  RapidRescue / Driver
                </p>
                <h2 id="rr-trip-payment-title" className="!m-0 !text-[22px] !font-extrabold !leading-tight !text-white sm:!text-[26px]">
                  {stage === 'complete' ? 'Complete the journey' : paid ? 'Payment received' : 'Settle the trip fare'}
                </h2>
                <p id="rr-trip-payment-description" className="!mb-0 !mt-1.5 !text-xs !leading-5 !text-[#C9DFD2]">
                  {stage === 'complete'
                    ? 'Confirm the patient handover before closing this response.'
                    : 'The trip is finished. Payment is handled separately.'}
                </p>
              </div>
            </div>
            <button
              type="button" ref={closeButtonRef} onClick={onClose} disabled={busy}
              aria-label="Close dialog"
              className="!grid !size-10 !min-h-10 !shrink-0 !place-items-center !rounded-xl !border !border-white/20 !bg-white/10 !p-0 !text-white hover:!bg-white/20 disabled:!opacity-50"
            ><X size={19} /></button>
          </div>
          <div className="relative mt-5 grid grid-cols-2 gap-2" aria-label="Completion progress">
            {[{ number: '01', label: 'Patient handover' }, { number: '02', label: 'Payment review' }].map((item, index) => {
              const current = stage === 'complete' ? 0 : 1;
              return (
                <div key={item.number} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${index === current
                  ? 'border-[#ECD397]/70 bg-[#ECD397]/15 text-[#FFE6AE]'
                  : index < current ? 'border-[#82CDB1]/40 bg-[#0F7359] text-white'
                    : 'border-white/15 bg-white/[.07] text-[#C3D7CA]'}`}>
                  <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-white/15 text-[11px] font-extrabold">
                    {index < current ? <Check size={15} /> : item.number}
                  </span>
                  <span className="text-xs font-bold">{item.label}</span>
                </div>
              );
            })}
          </div>
        </header>

        <main className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6">
          {stage === 'complete' ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-[#DCE8DF] bg-white shadow-[0_4px_18px_rgba(21,61,42,.035)]">
                <div className="border-b border-[#E5EFE8] bg-[#F5F9F5] px-4 py-3.5 sm:px-5">
                  <div className="flex items-center gap-2 font-bold text-[#1A4735]">
                    <CircleCheck size={19} className="text-[#0E785B]" /> Journey details
                  </div>
                </div>
                <div className="space-y-3 px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
                    <span className="text-[#708477]">Destination hospital</span>
                    <strong className="max-w-[65%] text-right text-[#254737]">{hospitalName}</strong>
                  </div>
                  <div className="h-px bg-[#E9F0E9]" />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-[#708477]">Earlier estimated fare</span>
                    <strong className="text-lg font-extrabold text-[#135D45]">
                      {trip?.fareQuote?.estimatedTotalPaisa != null
                        ? formatTaka(trip.fareQuote.estimatedTotalPaisa)
                        : 'Not available'}
                    </strong>
                  </div>
                  <p className="!m-0 !text-xs !leading-5 !text-[#77897F]">
                    This is only the earlier estimate. The final invoice will be shown after completion.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-[#DBE8E0] bg-[#F2F8F3] p-4">
                <ShieldCheck size={21} className="mt-0.5 shrink-0 text-[#087558]" />
                <div>
                  <p className="!m-0 !text-sm !font-bold !text-[#244E3B]">Patient safety comes first</p>
                  <p className="!mb-0 !mt-1 !text-sm !leading-6 !text-[#657D6D]">
                    Only complete the response when the patient has reached the destination and been safely handed over.
                    You can confirm payment afterward.
                  </p>
                </div>
              </div>

              <button
                type="button" role="checkbox" aria-checked={handoverConfirmed}
                onClick={() => setHandoverConfirmed(value => !value)}
                className={`!flex !w-full !items-center !gap-3 !rounded-2xl !border-2 !px-4 !py-4 !text-left transition-colors ${handoverConfirmed
                  ? '!border-[#0C8063] !bg-[#EAF7EE]' : '!border-[#D5E4D8] !bg-white hover:!bg-[#F7FBF8]'}`}
              >
                <span className={`grid size-[23px] shrink-0 place-items-center rounded-[7px] border-2 ${handoverConfirmed
                  ? 'border-[#0B755B] bg-[#0B755B] text-white' : 'border-[#9CB7A4] bg-white text-transparent'}`}>
                  <Check size={15} strokeWidth={3} />
                </span>
                <span className="text-sm font-semibold leading-6 text-[#234939]">
                  I confirm that the patient has been safely handed over at the hospital.
                </span>
              </button>
            </>
          ) : (
            <>
              {invoiceReady ? (
                <div className="overflow-hidden rounded-2xl border border-[#CFE6D7] bg-white shadow-[0_5px_22px_rgba(21,71,42,.04)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EDF8F0] px-4 py-3 sm:px-5">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-[#426D55]">
                      <ReceiptText size={17} /> Final invoice · {invoice.invoiceNumber || 'Issued'}
                    </span>
                    <span className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide ${paid
                      ? 'bg-[#D5EFDD] text-[#0F7050]' : 'bg-[#FFF1D8] text-[#926321]'}`}>
                      {paid ? 'Paid' : 'Awaiting payment'}
                    </span>
                  </div>
                  <div className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
                    <div>
                      <p className="!mb-1 !text-xs !font-semibold !text-[#748979]">Final amount to collect</p>
                      <p className="!m-0 !text-[36px] !font-extrabold !leading-none !tracking-tight !text-[#086448] sm:!text-[42px]">
                        {amount}
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <p className="!mb-1 !text-xs !font-semibold !text-[#809184]">Payment currency</p>
                      <p className="!m-0 !text-sm !font-bold !text-[#24523B]">Bangladeshi Taka (BDT)</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div role="status" className="flex items-start gap-3 rounded-2xl border border-[#EFD79B] bg-[#FFF9EB] p-4 text-[#825C1B]">
                  <Info size={22} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="!m-0 !font-bold">Final invoice needs review</p>
                    <p className="!mb-0 !mt-1 !text-sm !leading-6">
                      The journey is complete, but the final fare is not approved. Do not collect an unconfirmed amount. An administrator must review it.
                    </p>
                  </div>
                </div>
              )}

              {paid ? (
                <div role="status" className="flex items-center gap-3 rounded-2xl border border-[#CBE9D6] bg-[#ECF9F0] p-4 text-[#0D7051]">
                  <CheckCircle2 size={23} className="shrink-0" />
                  <div><p className="!m-0 !font-bold">Payment confirmed</p><p className="!mb-0 !mt-1 !text-xs">No further collection is required.</p></div>
                </div>
              ) : onlinePending ? (
                <div role="status" className="flex items-start gap-3 rounded-2xl border border-[#C7E1F1] bg-[#EEF7FF] p-4 text-[#235E82]">
                  <LockKeyhole size={21} className="mt-0.5 shrink-0" />
                  <div><p className="!m-0 !font-bold">Online payment in progress</p><p className="!mb-0 !mt-1 !text-sm !leading-5">Wait for SSLCommerz to verify the transaction. Do not collect cash in parallel.</p></div>
                </div>
              ) : invoiceReady ? (
                <>
                  <div>
                    <h3 className="!m-0 !text-base !font-extrabold !text-[#1B4535]">How was this trip paid?</h3>
                    <p className="!mb-0 !mt-1 !text-sm !text-[#718579]">Choose the actual payment status. Only confirm cash that you really received.</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Payment collection choices">
                    {choices.map(choice => {
                      const Icon = choice.icon;
                      const selected = choice.value === paymentChoice;
                      return (
                        <button
                          key={choice.value} type="button" aria-pressed={selected}
                          onClick={() => { setPaymentChoice(choice.value); setCashConfirmed(false); }}
                          className={`!relative !flex !min-h-[142px] !w-full !flex-col !items-start !gap-2 !rounded-2xl !border-2 !p-3.5 !text-left !shadow-none transition-all sm:!min-h-[155px] ${selected
                            ? '!border-[#0E8061] !bg-[#EFF9F2] !shadow-[0_4px_15px_rgba(12,97,71,.08)]'
                            : '!border-[#DFE9E1] !bg-white hover:!border-[#B6D3C1] hover:!bg-[#FCFEFC]'}`}
                        >
                          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${selected
                            ? 'bg-[#D6F1E1] text-[#0B7758]' : 'bg-[#F1F5F1] text-[#5C7968]'}`}>
                            <Icon size={20} />
                          </span>
                          {selected && <span className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-[#0F755A] text-white"><Check size={15} /></span>}
                          <span className="!text-[13px] !font-extrabold !leading-5 !text-[#224938]">{choice.heading}</span>
                          <span className="!text-[11px] !leading-4 !text-[#698175]">{choice.description}</span>
                        </button>
                      );
                    })}
                  </div>

                  {paymentChoice === 'cash' && (
                    <button
                      type="button" role="checkbox" aria-checked={cashConfirmed}
                      onClick={() => setCashConfirmed(value => !value)}
                      className={`!flex !w-full !items-center !gap-3 !rounded-xl !border !p-3.5 !text-left ${cashConfirmed
                        ? '!border-[#B4DBC1] !bg-[#EFF9F0]' : '!border-[#EAD9B0] !bg-[#FFF9EA]'}`}
                    >
                      <span className={`grid size-[22px] shrink-0 place-items-center rounded-[6px] border-2 ${cashConfirmed
                        ? 'border-[#0E8061] bg-[#0E8061] text-white' : 'border-[#B7A06B] bg-white text-transparent'}`}><Check size={15} strokeWidth={3} /></span>
                      <span className="!text-xs !font-semibold !leading-5 !text-[#5B573F]">
                        I personally received <strong>{amount}</strong> in cash. Record the collection.
                      </span>
                    </button>
                  )}
                  {paymentChoice === 'online' && (
                    <div className="flex items-start gap-3 rounded-xl border border-[#D9E6EE] bg-[#F2F8FC] p-3.5 text-xs leading-5 text-[#3D6A85]">
                      <CreditCard size={19} className="mt-0.5 shrink-0" />
                      <span>The patient must choose <strong>Pay online</strong> in the Reporter page. Only SSLCommerz can confirm an online payment.</span>
                    </div>
                  )}
                  {paymentChoice === 'later' && (
                    <div className="flex items-start gap-3 rounded-xl border border-[#E5E9DE] bg-[#F6F8F2] p-3.5 text-xs leading-5 text-[#6B7D67]">
                      <Info size={19} className="mt-0.5 shrink-0" />
                      <span>The response stays completed. The invoice remains unpaid until payment is verified or cash is confirmed.</span>
                    </div>
                  )}
                </>
              ) : null}
              <p className="!mb-0 !flex !items-start !gap-2 !text-[11px] !leading-5 !text-[#7A8E80]">
                <ShieldCheck size={15} className="mt-0.5 shrink-0" />
                SSLCommerz Sandbox uses test transactions only. It does not transfer real money.
              </p>
            </>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-[#F1C8C7] bg-[#FFF0F0] p-3.5 text-sm font-medium text-[#A33032]">
              {error}
            </div>
          )}
        </main>

        <footer style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }} className="!flex !shrink-0 !flex-col-reverse !gap-2.5 !border-0 !border-t !border-[#DBE7DF] !bg-white !px-4 !py-4 sm:!flex-row sm:!items-center sm:!justify-between sm:!gap-3 sm:!px-7 sm:!py-5">
          <button type="button" className={secondaryClass} onClick={onClose} disabled={busy}>
            {stage === 'complete' ? 'Cancel' : 'Close for now'}
          </button>
          {stage === 'complete' ? (
            <button type="button" className={primaryClass} onClick={confirmCompletion} disabled={busy || !handoverConfirmed}>
              {busy ? <LoaderCircle className="animate-spin" size={18} /> : <CircleCheck size={18} />}
              Complete journey <ArrowRight size={17} />
            </button>
          ) : paymentUnavailable ? (
            <button type="button" className={primaryClass} onClick={onClose}>
              Back to dashboard <ArrowRight size={17} />
            </button>
          ) : (
            <button type="button" className={primaryClass} onClick={finishPaymentStep}
              disabled={busy || (paymentChoice === 'cash' && !cashConfirmed)}>
              {busy ? <LoaderCircle className="animate-spin" size={18} />
                : paymentChoice === 'cash' ? <Banknote size={18} /> : paymentChoice === 'online' ? <CreditCard size={18} /> : <Wallet size={18} />}
              {paymentChoice === 'cash' ? 'Confirm cash received' : paymentChoice === 'online' ? 'Finish — patient pays online' : 'Leave payment pending'}
              {paymentChoice === 'cash' && <Check size={17} />}
            </button>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}
