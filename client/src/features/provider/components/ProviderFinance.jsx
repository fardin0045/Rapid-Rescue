import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Banknote, Download, RefreshCw, Wallet } from 'lucide-react';
import { api } from '../../../services/api';
import { formatTaka } from '../../../components/dashboard/FareEstimate';
import { Feedback, MetricCard, StatePill, Surface, SurfaceHeader, outlineButton, tableClass, tableWrap } from '../../../components/dashboard/Primitives';
import { downloadInvoicePdf } from '../utils/invoicePdf';

function ExportInvoice({ invoice, ledger, providerName }) {
  const [failed, setFailed] = useState(false);
  const number = invoice?.invoiceNumber || ledger?.invoiceNumber;
  const available = number && (!invoice || (invoice.invoiceStatus === 'ISSUED' && Number.isFinite(invoice.finalTotalTaka)));
  if (!available) return <span className="text-xs text-[#657873]">Unavailable</span>;

  function handleExport() {
    setFailed(false);
    try {
      downloadInvoicePdf({ invoice, ledger, providerName });
    } catch {
      setFailed(true);
    }
  }

  return <>
    <button type="button" className={`${outlineButton} whitespace-nowrap`}
      aria-label={`Export PDF for ${number}`} onClick={handleExport}>
      <Download size={15} aria-hidden="true"/>Export PDF
    </button>
    {failed && <p role="alert" className="text-xs text-red-700">Could not create PDF. Please retry.</p>}
  </>;
}

export default function ProviderFinance({ providerName }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [transfers, setTransfers] = useState([]);
  const [forms, setForms] = useState({});
  const [busy, setBusy] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    try { const [finance, paymentRecords] = await Promise.all([api('/providers/me/finance'), api('/providers/me/settlements')]); setData(finance); setTransfers(paymentRecords); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  const totals = data?.totals || {};
  // The ledger can include older open balances outside the latest 150 invoices.
  const invoicesByNumber = new Map(data?.invoices?.map(row => [row.invoiceNumber, row]));
  const ledgerByNumber = new Map(data?.ledger?.map(row => [row.invoiceNumber, row]));
  const setField = (id, field, value) => setForms(old => ({...old, [id]: {...old[id], [field]: value}}));
  async function submitCommission(row) {
    const form = forms[row._id] || {};
    const amountTaka = Number(form.amount || row.remainingTaka);
    if (!Number.isFinite(amountTaka) || amountTaka <= 0 || amountTaka > row.remainingTaka) {
      setError('Enter a positive amount within the outstanding commission.'); return;
    }
    if (!form.reference?.trim() || !form.method) { setError('Select the transfer method and enter the real transaction reference.'); return; }
    if (!window.confirm(`Have you already transferred ${formatTaka(amountTaka)} to RapidRescue? This submits a claim for admin verification; it does not send money.`)) return;
    setBusy(row._id); setNotice(''); setError('');
    try {
      await api('/providers/me/settlements/commission', { method:'POST', body:{ ledgerId:row._id, amountTaka, method:form.method, reference:form.reference.trim(), note:form.note || '' } });
      setForms(old => ({...old, [row._id]:{}}));
      setNotice('Commission payment submitted. An administrator must verify the transfer before your due is reduced.');
      await reload();
    } catch (err) { setError(err.message); } finally { setBusy(''); }
  }
  return <div className="space-y-5">
    <Feedback error={error} onRetry={reload}/>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <Surface><SurfaceHeader icon={Wallet} title="How settlement payments work" subtitle="Cash-trip commission is payable by the provider; online-trip earnings are payable by RapidRescue."/>
      <p className="text-sm text-[#536b5b]">Pay commission externally to RapidRescue's verified destination, then submit the real transaction reference below for admin verification. This form does not initiate a money transfer. For online-trip payouts, the administrator transfers to your account set under Service profile. Never treat a reference alone as proof of payment.</p>
      {data?.commissionPaymentDestinations?.bkash && <p className="text-sm"><b>RapidRescue bKash destination:</b> {data.commissionPaymentDestinations.bkash}</p>}
      {data?.commissionPaymentDestinations?.bank && <p className="text-sm"><b>RapidRescue bank destination:</b> {data.commissionPaymentDestinations.bank}</p>}
      {!data?.commissionPaymentDestinations?.bkash && !data?.commissionPaymentDestinations?.bank && <p className="text-sm text-amber-800">No official payment destination is configured. Contact RapidRescue administration to verify the receiving account before transferring money.</p>}
    </Surface>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard title="Paid trip value" value={loading ? '…' : formatTaka(totals.grossTaka || 0)} icon={Banknote}/>
      <MetricCard title="Your 90% share" value={loading ? '…' : formatTaka(totals.providerNetTaka || 0)} icon={Wallet} accent="gold"/>
      <MetricCard title="Commission due" value={loading ? '…' : formatTaka(totals.commissionDueTaka || 0)} icon={ArrowUpRight}/>
      <MetricCard title="Payout due" value={loading ? '…' : formatTaka(totals.payoutDueTaka || 0)} icon={ArrowDownLeft} accent="gold"/>
    </div>
    <Surface>
      <SurfaceHeader icon={Wallet} title="Settlement ledger" subtitle="Cash collections create commission due to RapidRescue. Online payments create provider payouts due from the platform." action={<button className={outlineButton} onClick={reload} disabled={loading}><RefreshCw size={15}/>Refresh</button>}/>
      {!data?.ledger?.length ? <p className="!mb-0 text-sm text-[#728678]">No paid trips have been recorded yet.</p> : (
        <div className={tableWrap}>
          <table className={tableClass}>
            <thead><tr><th>Invoice</th><th>Collection</th><th>Settlement direction</th><th>Commission</th><th>Provider share</th><th>Status</th><th>Download</th></tr></thead>
            <tbody>{data.ledger.map(row => (
              <tr key={row._id}>
                <td><b>{row.invoiceNumber || '—'}</b></td>
                <td>{row.collectionMethod}</td>
                <td>{row.settlementDirection === 'PROVIDER_OWES_PLATFORM' ? 'You owe platform' : 'Platform owes you'}</td>
                <td>{formatTaka(row.platformCommissionTaka)}</td>
                <td>{formatTaka(row.providerNetTaka)}</td>
                <td><StatePill value={row.settlementStatus}/></td>
                <td><ExportInvoice providerName={providerName} ledger={row} invoice={invoicesByNumber.get(row.invoiceNumber)}/></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Surface>
    <Surface>
      <SurfaceHeader icon={ArrowUpRight} title="Pay outstanding commission" subtitle="Submit one cash-trip invoice payment at a time. Partial payments are supported after admin verification."/>
      {!data?.ledger?.some(x => x.settlementDirection === 'PROVIDER_OWES_PLATFORM' && x.remainingTaka > 0) ? <p className="text-sm text-[#728678]">No outstanding commission on the displayed invoices.</p> : (
        <div className="space-y-3">
          {data.ledger.filter(x=>x.settlementDirection === 'PROVIDER_OWES_PLATFORM' && x.remainingTaka>0).map(row => {
            const pending = transfers.some(t=>String(t.ledgerId)===String(row._id) && t.status==='PENDING');
            const form = forms[row._id] || {};
            return <div key={row._id} className="rounded-xl border border-[#dce8df] p-3 space-y-2">
              <div className="flex flex-wrap justify-between gap-2 text-sm"><b>{row.invoiceNumber}</b><span>Remaining: <b>{formatTaka(row.remainingTaka)}</b></span></div>
              {pending ? <p className="text-sm text-amber-700">Payment pending admin verification. New claims for this invoice are temporarily disabled.</p> : <>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <label className="text-xs">Amount (৳)<input className="mt-1 w-full rounded-lg border p-2" type="number" min="0.01" max={row.remainingTaka} step="0.01" placeholder={String(row.remainingTaka)} value={form.amount ?? ''} onChange={e=>setField(row._id,'amount',e.target.value)}/></label>
                  <label className="text-xs">Payment method<select className="mt-1 w-full rounded-lg border p-2" value={form.method || ''} onChange={e=>setField(row._id,'method',e.target.value)}><option value="">Choose method</option><option value="BKASH">bKash</option><option value="BANK">Bank transfer</option><option value="CASH">Cash receipt</option><option value="OTHER">Other</option></select></label>
                  <label className="text-xs">Transaction / receipt reference<input className="mt-1 w-full rounded-lg border p-2" maxLength={120} placeholder="Actual transfer reference" value={form.reference || ''} onChange={e=>setField(row._id,'reference',e.target.value)}/></label>
                </div>
                <button className={outlineButton} disabled={busy===row._id} onClick={()=>submitCommission(row)}>Submit payment for verification</button>
              </>}
            </div>;
          })}
        </div>
      )}
    </Surface>
    <Surface><SurfaceHeader icon={Wallet} title="Settlement payment history" subtitle="Claims, verified commission remittances and admin-to-provider payouts."/>
      {!transfers.length ? <p className="text-sm text-[#728678]">No settlement payments recorded.</p> : <div className={tableWrap}><table className={tableClass}><thead><tr><th>Invoice</th><th>Direction</th><th>Amount</th><th>Method</th><th>Reference</th><th>Status</th><th>Admin note</th></tr></thead><tbody>{transfers.map(t=><tr key={t._id}><td>{t.invoiceNumber || '—'}</td><td>{t.direction === 'PROVIDER_OWES_PLATFORM' ? 'You paid platform' : 'Platform paid you'}</td><td>{formatTaka(t.amountTaka)}</td><td>{t.method}</td><td>{t.reference}</td><td><StatePill value={t.status}/></td><td>{t.reviewNote || '—'}</td></tr>)}</tbody></table></div>}
    </Surface>
    <Surface>
      <SurfaceHeader icon={Banknote} title="Trip invoices" subtitle="Final invoices and payment status for your ambulance service."/>
      {!data?.invoices?.length ? <p className="!mb-0 text-sm text-[#728678]">No invoices yet.</p> : (
        <div className={tableWrap}>
          <table className={tableClass}>
            <thead><tr><th>Invoice</th><th>Issued</th><th>Gross fare</th><th>Platform fee</th><th>Provider share</th><th>Payment</th><th>Download</th></tr></thead>
            <tbody>{data.invoices.map(row => (
              <tr key={row.invoiceNumber}>
                <td><b>{row.invoiceNumber}</b></td>
                <td>{row.issuedAt ? new Date(row.issuedAt).toLocaleDateString() : '—'}</td>
                <td>{row.finalTotalTaka == null ? 'Review' : formatTaka(row.finalTotalTaka)}</td>
                <td>{row.platformCommissionTaka == null ? '—' : formatTaka(row.platformCommissionTaka)}</td>
                <td>{row.providerNetTaka == null ? '—' : formatTaka(row.providerNetTaka)}</td>
                <td><StatePill value={row.paymentStatus}/></td>
                <td><ExportInvoice providerName={providerName} invoice={row} ledger={ledgerByNumber.get(row.invoiceNumber)}/></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </Surface>
    <p className="!mb-0 text-xs !leading-relaxed !text-[#84948A]">The settlement ledger is an accounting record. Payment submissions require admin verification; admin payouts are manually recorded after an actual external transfer. No funds move through these forms.</p>
  </div>;
}
