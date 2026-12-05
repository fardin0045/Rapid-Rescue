import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Banknote, RefreshCw, Wallet } from 'lucide-react';
import { api } from '../../../services/api';
import { formatPaisa } from '../../../components/dashboard/FareEstimate';
import { Feedback, MetricCard, StatePill, Surface, SurfaceHeader, outlineButton, tableClass, tableWrap } from '../../../components/dashboard/Primitives';

export default function ProviderFinance() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    try { setData(await api('/providers/me/finance')); setError(''); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  const totals = data?.totals || {};
  return <div className="space-y-5">
    <Feedback error={error} onRetry={reload}/>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <MetricCard title="Paid trip value" value={loading ? '…' : formatPaisa(totals.grossPaisa || 0)} icon={Banknote}/>
      <MetricCard title="Your 90% share" value={loading ? '…' : formatPaisa(totals.providerNetPaisa || 0)} icon={Wallet} accent="gold"/>
      <MetricCard title="Commission due" value={loading ? '…' : formatPaisa(totals.commissionDuePaisa || 0)} icon={ArrowUpRight}/>
      <MetricCard title="Payout due" value={loading ? '…' : formatPaisa(totals.payoutDuePaisa || 0)} icon={ArrowDownLeft} accent="gold"/>
    </div>
    <Surface>
      <SurfaceHeader icon={Wallet} title="Settlement ledger" subtitle="Cash collections create commission due to RapidRescue. Online payments create provider payouts due from the platform." action={<button className={outlineButton} onClick={reload} disabled={loading}><RefreshCw size={15}/>Refresh</button>}/>
      {!data?.ledger?.length ? <p className="!mb-0 text-sm text-[#728678]">No paid trips have been recorded yet.</p> : <div className={tableWrap}><table className={tableClass}><thead><tr><th>Invoice</th><th>Collection</th><th>Settlement direction</th><th>Commission</th><th>Provider share</th><th>Status</th></tr></thead><tbody>{data.ledger.map(row => <tr key={row._id}><td><b>{row.invoiceNumber || '—'}</b></td><td>{row.collectionMethod}</td><td>{row.settlementDirection === 'PROVIDER_OWES_PLATFORM' ? 'You owe platform' : 'Platform owes you'}</td><td>{formatPaisa(row.platformCommissionPaisa)}</td><td>{formatPaisa(row.providerNetPaisa)}</td><td><StatePill value={row.settlementStatus}/></td></tr>)}</tbody></table></div>}
    </Surface>
    <Surface>
      <SurfaceHeader icon={Banknote} title="Trip invoices" subtitle="Final invoices and payment status for your ambulance service."/>
      {!data?.invoices?.length ? <p className="!mb-0 text-sm text-[#728678]">No invoices yet.</p> : <div className={tableWrap}><table className={tableClass}><thead><tr><th>Invoice</th><th>Issued</th><th>Gross fare</th><th>Platform fee</th><th>Provider share</th><th>Payment</th></tr></thead><tbody>{data.invoices.map(row => <tr key={row.invoiceNumber}><td><b>{row.invoiceNumber}</b></td><td>{row.issuedAt ? new Date(row.issuedAt).toLocaleDateString() : '—'}</td><td>{row.finalTotalPaisa == null ? 'Review' : formatPaisa(row.finalTotalPaisa)}</td><td>{row.platformCommissionPaisa == null ? '—' : formatPaisa(row.platformCommissionPaisa)}</td><td>{row.providerNetPaisa == null ? '—' : formatPaisa(row.providerNetPaisa)}</td><td><StatePill value={row.paymentStatus}/></td></tr>)}</tbody></table></div>}
    </Surface>
    <p className="!mb-0 text-xs !leading-relaxed !text-[#84948A]">Settlement totals are accounting records, not bank transfers. An administrator records the settlement reference after an actual transfer or commission remittance.</p>
  </div>;
}
