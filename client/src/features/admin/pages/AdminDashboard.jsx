import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  BadgeCheck,
  Banknote,
  Building2,
  CreditCard,
  FileText,
  RefreshCw,
  ShieldCheck,
  Users,
  Wallet,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../../../services/api';
import WorkspaceShell from '../../../components/layout/WorkspaceShell';
import { formatTaka } from '../../../components/dashboard/FareEstimate';
import {
  BlankState,
  Feedback,
  MetricCard,
  StatePill,
  Surface,
  SurfaceHeader,
  WorkTitle,
  fieldClass,
  outlineButton,
  primaryButton,
  tableClass,
  tableWrap,
} from '../../../components/dashboard/Primitives';

const pages = {
  overview: [
    'Platform overview',
    'Monitor emergency operations, partner approvals and financial activity.',
  ],
  providers: [
    'Provider management',
    'Review ambulance service registrations and manage partner access.',
  ],
  drivers: [
    'Driver management',
    'Approve driver accounts after their provider has been approved.',
  ],
  fleet: [
    'Ambulance fleet',
    'Review registered vehicles and control platform-wide vehicle readiness.',
  ],
  requests: [
    'Emergency requests',
    'Review current and historical emergency activity.',
  ],
  finance: [
    'Finance & payments',
    'Review invoices, payment transactions, commission and provider settlements.',
  ],
  pricing: [
    'Platform fare settings',
    'Set the platform-owned fare rates and commission for each ambulance type.',
  ],
  audit: [
    'Administrative activity',
    'Review the history of administrator actions.',
  ],
};
const moneyInput = (value) => Number(value ?? 0).toFixed(2);
const validTakaInput = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) &&
    amount >= 0 &&
    Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6
    ? Math.round(amount * 100) / 100
    : NaN;
};

function DataTable({ headers, children }) {
  return (
    <div className={tableWrap}>
      <table className={tableClass}>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export default function AdminDashboard({ user, onLogout }) {
  const [params, setParams] = useSearchParams();
  const tab = Object.hasOwn(pages, params.get('tab'))
    ? params.get('tab')
    : 'overview';
  const [data, setData] = useState(null);
  // Keep fetched data associated with the tab that requested it. Without this
  // guard, React briefly renders the previous tab's data in the newly selected
  // tab before the loading effect runs.
  const [dataTab, setDataTab] = useState(null);
  const currentData = dataTab === tab ? data : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busyId, setBusyId] = useState('');
  const [reviewAmounts, setReviewAmounts] = useState({});
  const [settlementRefs, setSettlementRefs] = useState({});
  const [payoutForms, setPayoutForms] = useState({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    setData(null);
    setDataTab(null);
    try {
      let result;
      if (tab === 'overview') result = await api('/admin/overview');
      else if (tab === 'providers') result = await api('/admin/providers');
      else if (tab === 'drivers') result = await api('/admin/drivers');
      else if (tab === 'fleet') result = await api('/admin/ambulances');
      else if (tab === 'requests') result = await api('/admin/emergencies');
      else if (tab === 'pricing') result = await api('/admin/pricing');
      else if (tab === 'audit') result = await api('/admin/audit');
      else {
        const [invoices, payments, ledger, settlements] = await Promise.all([
          api('/admin/invoices'),
          api('/admin/payments'),
          api('/admin/ledger'),
          api('/admin/settlements'),
        ]);
        result = { invoices, payments, ledger, settlements };
      }
      setData(result);
      setDataTab(tab);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    reload();
  }, [reload]);
  useEffect(() => {
    setSuccess('');
  }, [tab]);

  async function perform(id, task, message) {
    setBusyId(id);
    setError('');
    setSuccess('');
    try {
      await task();
      setSuccess(message);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }
  const changeProviderStatus = (id, status) =>
    perform(
      id,
      () =>
        api(`/admin/providers/${id}/status`, {
          method: 'PATCH',
          body: { status },
        }),
      `Provider status changed to ${status}.`,
    );
  const changeDriverStatus = (id, status) =>
    perform(
      id,
      () =>
        api(`/admin/drivers/${id}/status`, {
          method: 'PATCH',
          body: { status },
        }),
      `Driver approval changed to ${status}.`,
    );
  const changeAmbulanceStatus = (id, serviceStatus) =>
    perform(
      id,
      () =>
        api(`/admin/ambulances/${id}/status`, {
          method: 'PATCH',
          body: { serviceStatus },
        }),
      `Ambulance status changed to ${serviceStatus}.`,
    );
  async function issueInvoice(id) {
    const amount = validTakaInput(reviewAmounts[id]);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid final fare in BDT.');
      return;
    }
    await perform(
      id,
      () =>
        api(`/admin/invoices/${id}/issue`, {
          method: 'POST',
          body: {
            amountTaka: amount,
            note: 'Manually reviewed and issued by platform administrator.',
          },
        }),
      'Reviewed invoice issued and is ready for payment.',
    );
  }
  async function reviewSettlement(id, decision) {
    if (decision === 'CONFIRM' && !window.confirm('Have you independently verified receipt of this commission payment? Confirming reduces the provider due.')) return;
    const note = decision === 'REJECT' ? window.prompt('Reason for rejection (required):') : '';
    if (decision === 'REJECT' && (!note || !note.trim())) return;
    await perform(id, ()=>api(`/admin/settlements/${id}/review`, {method:'PATCH', body:{decision, note:note || ''}}), decision==='CONFIRM'?'Commission payment verified.':'Commission claim rejected.');
  }
  async function payProvider(row) {
    const form = payoutForms[row._id] || {};
    const amountTaka = Number(form.amount || row.remainingTaka);
    if (!Number.isFinite(amountTaka) || amountTaka<=0 || amountTaka > row.remainingTaka) { setError('Invalid payout amount.'); return; }
    if (!form.method || !form.reference?.trim()) { setError('Enter the actual payout method and reference.'); return; }
    if (!window.confirm(`Confirm that ${formatTaka(amountTaka)} was ALREADY transferred to this provider outside RapidRescue? This will reduce the outstanding payout.`)) return;
    await perform(row._id, ()=>api('/admin/settlements/payouts',{method:'POST',body:{ledgerId:row._id, amountTaka, method:form.method, reference:form.reference.trim(), transferConfirmed:true}}),'Provider payout recorded.');
  }
  async function savePolicy(policy, form) {
    const payload = {
      baseFareTaka: validTakaInput(form.baseFare),
      perKmTaka: validTakaInput(form.perKm),
      minimumFareTaka: validTakaInput(form.minimumFare),
      waitingPerMinuteTaka: validTakaInput(form.waitingPerMinute),
      commissionRateBps: Math.round(Number(form.commission) * 100),
    };
    if (
      ![
        payload.baseFareTaka,
        payload.perKmTaka,
        payload.minimumFareTaka,
        payload.waitingPerMinuteTaka,
      ].every(Number.isFinite)
    ) {
      setError('Enter valid Taka amounts with no more than 2 decimal places.');
      return;
    }
    await perform(
      policy.ambulanceType,
      () =>
        api(`/admin/pricing/${policy.ambulanceType}`, {
          method: 'PATCH',
          body: payload,
        }),
      `${policy.ambulanceType} fare policy updated.`,
    );
  }

  return (
    <WorkspaceShell
      role="admin"
      user={user}
      activeTab={tab}
      onLogout={onLogout}
    >
      <WorkTitle
        eyebrow="RAPIDRESCUE ADMINISTRATION"
        title={pages[tab][0]}
        subtitle={pages[tab][1]}
        tag={<StatePill value="Admin access" type="good" />}
        action={
          <button
            type="button"
            className={outlineButton}
            disabled={loading}
            onClick={reload}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        }
      />
      <div className="mb-5">
        <Feedback error={error} success={success} onRetry={reload} />
      </div>
      {loading ? (
        <Surface>
          <p className="!mb-0 text-sm text-[#728678]">
            Loading administration data…
          </p>
        </Surface>
      ) : error ? (
        <Surface>
          <p
            role="alert"
            className="!mb-2 text-sm font-semibold text-[#B42332]"
          >
            This section could not be loaded.
          </p>
          <p className="!mb-3 text-sm text-[#728678]">
            Your data has not been changed. Retry the request to continue.
          </p>
          <button type="button" className={outlineButton} onClick={reload}>
            Try again
          </button>
        </Surface>
      ) : !currentData ? (
        <Surface>
          <p className="!mb-0 text-sm text-[#728678]">
            Preparing this section…
          </p>
        </Surface>
      ) : (
        <>
          {tab === 'overview' && (
            <Overview data={currentData} onNavigate={setParams} />
          )}
          {tab === 'providers' && (
            <Providers
              rows={currentData}
              busyId={busyId}
              onStatus={changeProviderStatus}
            />
          )}
          {tab === 'drivers' && (
            <Drivers
              rows={currentData}
              busyId={busyId}
              onStatus={changeDriverStatus}
            />
          )}
          {tab === 'fleet' && (
            <Fleet
              rows={currentData}
              busyId={busyId}
              onStatus={changeAmbulanceStatus}
            />
          )}
          {tab === 'requests' && <Requests rows={currentData} />}
          {tab === 'finance' && (
            <Finance
              data={currentData}
              busyId={busyId}
              reviewAmounts={reviewAmounts}
              setReviewAmounts={setReviewAmounts}
              settlementRefs={settlementRefs}
              setSettlementRefs={setSettlementRefs}
              onIssue={issueInvoice}
              onReview={reviewSettlement}
              onPayProvider={payProvider}
              payoutForms={payoutForms}
              setPayoutForms={setPayoutForms}
            />
          )}
          {tab === 'pricing' && (
            <Pricing rows={currentData} busyId={busyId} onSave={savePolicy} />
          )}
          {tab === 'audit' && <Audit rows={currentData} />}
        </>
      )}
    </WorkspaceShell>
  );
}

function Overview({ data, onNavigate }) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard title="Total accounts" value={data.users} icon={Users} />
        <MetricCard
          title="Provider partners"
          value={data.providers}
          icon={Building2}
          accent="gold"
        />
        <MetricCard
          title="Pending approvals"
          value={(data.pendingProviders || 0) + (data.pendingDrivers || 0)}
          icon={BadgeCheck}
        />
        <MetricCard
          title="Active emergencies"
          value={data.activeEmergencies}
          icon={Activity}
        />
        <MetricCard
          title="Registered ambulances"
          value={data.ambulances}
          icon={Ambulance}
        />
        <MetricCard
          title="Completed trips"
          value={data.completedTrips}
          icon={ShieldCheck}
          accent="gold"
        />
        <MetricCard
          title="Paid trip value"
          value={formatTaka(data.paid?.grossTaka || 0)}
          icon={Banknote}
        />
        <MetricCard
          title="Platform commission"
          value={formatTaka(data.paid?.commissionTaka || 0)}
          icon={Wallet}
          accent="gold"
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Surface>
          <SurfaceHeader
            icon={BadgeCheck}
            title="Approvals requiring attention"
            subtitle="Review new provider and driver registrations."
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#F4F8F4] p-4">
              <b className="text-2xl text-[#173A31]">
                {data.pendingProviders || 0}
              </b>
              <p className="!mb-3 !mt-1 text-xs text-[#73877B]">
                Providers pending
              </p>
              <button
                className={outlineButton}
                onClick={() => onNavigate({ tab: 'providers' })}
              >
                Review providers
              </button>
            </div>
            <div className="rounded-xl bg-[#FBF7ED] p-4">
              <b className="text-2xl text-[#173A31]">
                {data.pendingDrivers || 0}
              </b>
              <p className="!mb-3 !mt-1 text-xs text-[#8C7A55]">
                Drivers pending
              </p>
              <button
                className={outlineButton}
                onClick={() => onNavigate({ tab: 'drivers' })}
              >
                Review drivers
              </button>
            </div>
          </div>
        </Surface>
        <Surface>
          <SurfaceHeader
            icon={CreditCard}
            title="Financial position"
            subtitle="Totals reflect confirmed paid invoices, not estimates."
          />
          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-[#718278]">Gross collected</span>
              <b>{formatTaka(data.paid?.grossTaka || 0)}</b>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#718278]">Platform commission</span>
              <b className="text-[#087967]">
                {formatTaka(data.paid?.commissionTaka || 0)}
              </b>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#718278]">Provider net share</span>
              <b>{formatTaka(data.paid?.providerNetTaka || 0)}</b>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#718278]">Open settlement entries</span>
              <b>{data.openLedger || 0}</b>
            </div>
          </div>
          <button
            className={`${outlineButton} mt-4`}
            onClick={() => onNavigate({ tab: 'finance' })}
          >
            Open finance
          </button>
        </Surface>
      </div>
    </div>
  );
}

function Providers({ rows, busyId, onStatus }) {
  return (
    <Surface>
      <SurfaceHeader
        icon={Building2}
        title="Registered providers"
        subtitle={`${rows.length} provider accounts in the platform.`}
      />
      {!rows.length ? (
        <BlankState icon={Building2} title="No providers registered" />
      ) : (
        <DataTable
          headers={[
            'Provider',
            'Account owner',
            'District',
            'Status',
            'Actions',
          ]}
        >
          {rows.map((row) => (
            <tr key={row._id}>
              <td>
                <b>{row.name}</b>
                <span className="block text-xs text-[#82958A]">
                  {row.contact || 'No contact supplied'}
                </span>
              </td>
              <td>
                {row.owner?.name || '—'}
                <span className="block text-xs text-[#82958A]">
                  {row.owner?.email || '—'}
                </span>
              </td>
              <td>{row.district || '—'}</td>
              <td>
                <StatePill value={row.status} />
              </td>
              <td>
                <div className="flex flex-wrap gap-2">
                  {row.status === 'pending' && (
                    <button
                      disabled={busyId === row._id}
                      className={primaryButton}
                      onClick={() => onStatus(row._id, 'approved')}
                    >
                      Approve
                    </button>
                  )}
                  {row.status !== 'suspended' && (
                    <button
                      disabled={busyId === row._id}
                      className={outlineButton}
                      onClick={() => onStatus(row._id, 'suspended')}
                    >
                      Suspend
                    </button>
                  )}
                  {row.status === 'suspended' && (
                    <button
                      disabled={busyId === row._id}
                      className={primaryButton}
                      onClick={() => onStatus(row._id, 'approved')}
                    >
                      Restore
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </Surface>
  );
}

function Drivers({ rows, busyId, onStatus }) {
  return (
    <Surface>
      <SurfaceHeader
        icon={Users}
        title="Driver accounts"
        subtitle="Drivers can only be approved after their provider is approved."
      />
      {!rows.length ? (
        <BlankState icon={Users} title="No drivers registered" />
      ) : (
        <DataTable
          headers={[
            'Driver',
            'Provider',
            'Ambulance',
            'Readiness',
            'Approval actions',
          ]}
        >
          {rows.map((row) => (
            <tr key={row._id}>
              <td>
                <b>{row.name}</b>
                <span className="block text-xs text-[#82958A]">
                  {row.user?.email || '—'} · {row.phone || 'No phone'}
                </span>
              </td>
              <td>
                {row.provider?.name || '—'}
                <span className="block text-xs text-[#82958A]">
                  Provider: {row.provider?.status || 'unknown'}
                </span>
              </td>
              <td>
                {row.ambulance?.vehicleCode || '—'}
                <span className="block text-xs capitalize text-[#82958A]">
                  {row.ambulance?.type || ''}
                </span>
              </td>
              <td>
                <StatePill value={row.availability} />
              </td>
              <td>
                <div className="flex flex-wrap items-center gap-2">
                  <StatePill value={row.approval} />
                  {row.approval === 'pending' && (
                    <button
                      disabled={
                        busyId === row._id ||
                        row.provider?.status !== 'approved'
                      }
                      className={primaryButton}
                      onClick={() => onStatus(row._id, 'approved')}
                    >
                      Approve
                    </button>
                  )}
                  {row.approval !== 'suspended' && (
                    <button
                      disabled={busyId === row._id}
                      className={outlineButton}
                      onClick={() => onStatus(row._id, 'suspended')}
                    >
                      Suspend
                    </button>
                  )}
                  {row.approval === 'suspended' && (
                    <button
                      disabled={
                        busyId === row._id ||
                        row.provider?.status !== 'approved'
                      }
                      className={primaryButton}
                      onClick={() => onStatus(row._id, 'approved')}
                    >
                      Restore
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </Surface>
  );
}

function Fleet({ rows, busyId, onStatus }) {
  return (
    <Surface>
      <SurfaceHeader
        icon={Ambulance}
        title="Registered ambulances"
        subtitle="Platform administrators can take vehicles out of service. Active-trip vehicles cannot be disabled."
      />
      {!rows.length ? (
        <BlankState icon={Ambulance} title="No ambulances registered" />
      ) : (
        <DataTable
          headers={[
            'Vehicle',
            'Provider',
            'Driver',
            'Type',
            'Service status',
            'Actions',
          ]}
        >
          {rows.map((row) => (
            <tr key={row._id}>
              <td>
                <b>{row.vehicleCode}</b>
              </td>
              <td>
                {row.provider?.name || '—'}
                <span className="block text-xs text-[#82958A]">
                  {row.provider?.status || 'unknown'}
                </span>
              </td>
              <td>
                {row.driver?.name || 'Unassigned'}
                <span className="block text-xs text-[#82958A]">
                  {row.driver?.approval || '—'} ·{' '}
                  {row.driver?.availability || '—'}
                </span>
              </td>
              <td className="capitalize">{row.type}</td>
              <td>
                <StatePill value={row.serviceStatus} />
              </td>
              <td>
                <div className="flex flex-wrap gap-2">
                  {row.serviceStatus !== 'ready' && (
                    <button
                      className={primaryButton}
                      disabled={busyId === row._id}
                      onClick={() => onStatus(row._id, 'ready')}
                    >
                      Mark ready
                    </button>
                  )}
                  {row.serviceStatus !== 'maintenance' && (
                    <button
                      className={outlineButton}
                      disabled={busyId === row._id}
                      onClick={() => onStatus(row._id, 'maintenance')}
                    >
                      Maintenance
                    </button>
                  )}
                  {row.serviceStatus !== 'inactive' && (
                    <button
                      className={outlineButton}
                      disabled={busyId === row._id}
                      onClick={() => onStatus(row._id, 'inactive')}
                    >
                      Deactivate
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </Surface>
  );
}

function Requests({ rows }) {
  return (
    <Surface>
      <SurfaceHeader
        icon={Activity}
        title="Emergency activity"
        subtitle="Latest emergency requests across the platform."
      />
      {!rows.length ? (
        <BlankState icon={Activity} title="No emergency requests yet" />
      ) : (
        <DataTable
          headers={[
            'Request',
            'Reporter',
            'Driver',
            'Location',
            'Status',
            'Created',
          ]}
        >
          {rows.map((row) => (
            <tr key={row._id}>
              <td>
                <b>{row.incidentType}</b>
                <span className="block text-xs text-[#82958A]">
                  {String(row._id).slice(-8).toUpperCase()}
                </span>
              </td>
              <td>
                {row.reporter?.name || '—'}
                <span className="block text-xs text-[#82958A]">
                  {row.reporter?.email || ''}
                </span>
              </td>
              <td>{row.driver?.name || 'Not assigned'}</td>
              <td>
                {row.district ||
                  (row.location
                    ? `${row.location.lat.toFixed(3)}, ${row.location.lng.toFixed(3)}`
                    : '—')}
              </td>
              <td>
                <StatePill value={row.state} />
              </td>
              <td>
                {row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}
              </td>
            </tr>
          ))}
        </DataTable>
      )}
    </Surface>
  );
}

function Finance({
  data,
  busyId,
  reviewAmounts,
  setReviewAmounts,
  settlementRefs,
  setSettlementRefs,
  onIssue,
  onReview,
  onPayProvider,
  payoutForms,
  setPayoutForms,
}) {
  const paid = data.invoices
    .filter((i) => i.paymentStatus === 'PAID')
    .reduce((sum, i) => sum + (i.finalTotalTaka || 0), 0);
  const commission = data.invoices
    .filter((i) => i.paymentStatus === 'PAID')
    .reduce((sum, i) => sum + (i.platformCommissionTaka || 0), 0);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          title="Invoices"
          value={data.invoices.length}
          icon={FileText}
        />
        <MetricCard
          title="Payments"
          value={data.payments.length}
          icon={CreditCard}
        />
        <MetricCard
          title="Paid amount"
          value={formatTaka(paid)}
          icon={Banknote}
        />
        <MetricCard
          title="Commission"
          value={formatTaka(commission)}
          icon={Wallet}
          accent="gold"
        />
      </div>
      <Surface>
        <SurfaceHeader
          icon={FileText}
          title="Invoices"
          subtitle="Invoices needing review must be issued before a reporter can pay."
        />
        {!data.invoices.length ? (
          <BlankState icon={FileText} title="No invoices yet" />
        ) : (
          <DataTable
            headers={[
              'Invoice',
              'Reporter',
              'Provider',
              'Amount',
              'Payment',
              'Review action',
            ]}
          >
            {data.invoices.map((row) => (
              <tr key={row._id}>
                <td>
                  <b>{row.invoiceNumber}</b>
                  <span className="block text-xs text-[#82958A]">
                    {row.issuedAt
                      ? new Date(row.issuedAt).toLocaleDateString()
                      : 'Not issued'}
                  </span>
                </td>
                <td>{row.reporter?.name || '—'}</td>
                <td>{row.provider?.name || '—'}</td>
                <td>
                  {row.finalTotalTaka == null
                    ? 'Needs review'
                    : formatTaka(row.finalTotalTaka)}
                </td>
                <td>
                  <StatePill value={row.paymentStatus} />
                </td>
                <td>
                  {row.invoiceStatus === 'NEEDS_REVIEW' ? (
                    <div className="flex min-w-[190px] gap-2">
                      <input
                        className={fieldClass}
                        aria-label="Reviewed fare in taka"
                        placeholder="Fare ৳"
                        value={reviewAmounts[row._id] || ''}
                        onChange={(e) =>
                          setReviewAmounts((old) => ({
                            ...old,
                            [row._id]: e.target.value,
                          }))
                        }
                      />
                      <button
                        className={primaryButton}
                        disabled={busyId === row._id}
                        onClick={() => onIssue(row._id)}
                      >
                        Issue
                      </button>
                    </div>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Surface>
      <Surface>
        <SurfaceHeader
          icon={CreditCard}
          title="Payment transactions"
          subtitle="Cash collection confirmations and SSLCommerz gateway results."
        />
        {!data.payments.length ? (
          <p className="!mb-0 text-sm text-[#728678]">
            No payment transactions yet.
          </p>
        ) : (
          <DataTable
            headers={[
              'Transaction',
              'Invoice',
              'Reporter',
              'Method',
              'Amount',
              'Status',
              'Date',
            ]}
          >
            {data.payments.map((row) => (
              <tr key={row._id}>
                <td>
                  <b>{row.transactionId}</b>
                </td>
                <td>{row.invoice?.invoiceNumber || '—'}</td>
                <td>{row.reporter?.name || '—'}</td>
                <td>{row.method}</td>
                <td>{formatTaka(row.amountTaka)}</td>
                <td>
                  <StatePill value={row.status} />
                  {row.failureReason && (
                    <span className="block max-w-[220px] text-xs text-red-600">
                      {row.failureReason}
                    </span>
                  )}
                </td>
                <td>
                  {row.createdAt
                    ? new Date(row.createdAt).toLocaleString()
                    : '—'}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Surface>
      <Surface>
        <SurfaceHeader icon={ArrowUpRight} title="Commission remittances awaiting verification" subtitle="Verify that funds were actually received before confirming a provider claim." />
        {!data.settlements?.some(t=>t.status==='PENDING') ? <p className="text-sm text-[#728678]">No commission claims awaiting verification.</p> : <DataTable headers={['Provider','Invoice','Amount','Method','Reference','Submitted','Actions']}>
          {data.settlements.filter(t=>t.status==='PENDING').map(t=><tr key={t._id}>
            <td>{t.provider}</td><td>{t.invoiceNumber || '—'}</td><td>{formatTaka(t.amountTaka)}</td><td>{t.method}</td><td>{t.reference}</td><td>{t.createdAt ? new Date(t.createdAt).toLocaleString() : '—'}</td>
            <td><div className="flex gap-2"><button className={primaryButton} disabled={busyId===t._id} onClick={()=>onReview(t._id,'CONFIRM')}>Verify received</button><button className={outlineButton} disabled={busyId===t._id} onClick={()=>onReview(t._id,'REJECT')}>Reject</button></div></td>
          </tr>)}
        </DataTable>}
      </Surface>
      <Surface>
        <SurfaceHeader icon={Wallet} title="Provider payouts & outstanding settlement ledger" subtitle="For online-trip earnings, transfer money externally first, then record its reference. Partial payouts are supported." />
        {!data.ledger.length ? <p className="text-sm text-[#728678]">No paid provider ledger entries yet.</p> : <DataTable headers={['Provider','Invoice','Direction','Remaining due','Status','Payment action']}>
          {data.ledger.map(row=><tr key={row._id}>
            <td><b>{row.provider}</b>{row.payoutMethod && <div className="mt-1 max-w-[200px] break-words text-xs text-[#718278]">{row.payoutMethod}: {row.payoutAccountName} / {row.payoutAccountNumber}</div>}</td><td>{row.invoiceNumber || '—'}</td>
            <td>{row.settlementDirection==='PROVIDER_OWES_PLATFORM'?'Provider → platform':'Platform → provider'}</td>
            <td>{formatTaka(row.remainingTaka)}</td><td><StatePill value={row.settlementStatus}/></td>
            <td>{row.settlementDirection==='PLATFORM_OWES_PROVIDER' && row.remainingTaka>0 ? <div className="min-w-[220px] space-y-2">
              <input className={fieldClass} type="number" min="0.01" step="0.01" max={row.remainingTaka} placeholder={`Amount (max ${row.remainingTaka})`} value={payoutForms[row._id]?.amount || ''} onChange={e=>setPayoutForms(o=>({...o,[row._id]:{...o[row._id],amount:e.target.value}}))}/>
              <select className={fieldClass} value={payoutForms[row._id]?.method||''} onChange={e=>setPayoutForms(o=>({...o,[row._id]:{...o[row._id],method:e.target.value}}))}><option value="">Method</option><option value="BANK">Bank transfer</option><option value="BKASH">bKash</option><option value="CASH">Cash</option><option value="OTHER">Other</option></select>
              <input className={fieldClass} maxLength={120} placeholder="Actual transaction reference" value={payoutForms[row._id]?.reference||''} onChange={e=>setPayoutForms(o=>({...o,[row._id]:{...o[row._id],reference:e.target.value}}))}/>
              <button className={primaryButton} disabled={busyId===row._id} onClick={()=>onPayProvider(row)}>Record completed payout</button>
            </div> : row.settlementDirection==='PROVIDER_OWES_PLATFORM' ? 'Provider submits payment for verification' : (row.settlementReference || 'Settled')}</td>
          </tr>)}
        </DataTable>}
      </Surface>
      <Surface><SurfaceHeader icon={CreditCard} title="Settlement payment history" subtitle="All provider remittances and completed admin payouts, with verification status."/>
        {!data.settlements?.length ? <p className="text-sm text-[#728678]">No settlement transfers recorded.</p> : <DataTable headers={['Provider','Invoice','Direction','Amount','Method','Reference','Status','Review note']}>
          {data.settlements.map(t=><tr key={t._id}><td>{t.provider}</td><td>{t.invoiceNumber || '—'}</td><td>{t.direction==='PROVIDER_OWES_PLATFORM'?'Commission received':'Provider paid'}</td><td>{formatTaka(t.amountTaka)}</td><td>{t.method}</td><td>{t.reference}</td><td><StatePill value={t.status}/></td><td>{t.reviewNote || '—'}</td></tr>)}
        </DataTable>}
      </Surface>
    </div>
  );
}

function Pricing({ rows, busyId, onSave }) {
  const [forms, setForms] = useState({});
  useEffect(() => {
    setForms(
      Object.fromEntries(
        rows.map((p) => [
          p.ambulanceType,
          {
            baseFare: moneyInput(p.baseFareTaka),
            perKm: moneyInput(p.perKmTaka),
            minimumFare: moneyInput(p.minimumFareTaka),
            waitingPerMinute: moneyInput(p.waitingPerMinuteTaka),
            commission: (p.commissionRateBps / 100).toString(),
          },
        ]),
      ),
    );
  }, [rows]);
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      {['basic', 'advanced'].map((type) => {
        const policy = rows.find((p) => p.ambulanceType === type);
        const form = forms[type] || {
          baseFare: '',
          perKm: '',
          minimumFare: '',
          waitingPerMinute: '0',
          commission: '10',
        };
        const update = (key, value) =>
          setForms((old) => ({ ...old, [type]: { ...form, [key]: value } }));
        return (
          <Surface key={type}>
            <SurfaceHeader
              icon={Ambulance}
              title={`${type === 'basic' ? 'Basic' : 'Advanced'} ambulance`}
              subtitle={`Platform policy ${policy ? `· version ${policy.version}` : '· not initialized'}`}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[#526B5F]">
                Base fare (৳)
                <input
                  className={`${fieldClass} mt-1`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.baseFare}
                  onChange={(e) => update('baseFare', e.target.value)}
                />
              </label>
              <label className="text-sm font-semibold text-[#526B5F]">
                Per billable km (৳)
                <input
                  className={`${fieldClass} mt-1`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.perKm}
                  onChange={(e) => update('perKm', e.target.value)}
                />
              </label>
              <label className="text-sm font-semibold text-[#526B5F]">
                Minimum fare (৳)
                <input
                  className={`${fieldClass} mt-1`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.minimumFare}
                  onChange={(e) => update('minimumFare', e.target.value)}
                />
              </label>
              <label className="text-sm font-semibold text-[#526B5F]">
                Waiting per minute (৳)
                <input
                  className={`${fieldClass} mt-1`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.waitingPerMinute}
                  onChange={(e) => update('waitingPerMinute', e.target.value)}
                />
              </label>
              <label className="text-sm font-semibold text-[#526B5F] sm:col-span-2">
                Platform commission (%)
                <input
                  className={`${fieldClass} mt-1`}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.commission}
                  onChange={(e) => update('commission', e.target.value)}
                />
              </label>
            </div>
            <p className="!my-3 !text-xs !leading-relaxed !text-[#839388]">
              All prices you enter are in Bangladeshi taka (৳). The system
              stores amounts precisely behind the scenes. New pricing applies
              only to future quotes; existing invoices remain unchanged.
            </p>
            <button
              className={primaryButton}
              disabled={!policy || busyId === type}
              onClick={() => onSave(policy, form)}
            >
              <Wallet size={16} />
              Save platform rates
            </button>
          </Surface>
        );
      })}
    </div>
  );
}

function Audit({ rows }) {
  const safeRows = Array.isArray(rows) ? rows : [];
  return (
    <Surface>
      <SurfaceHeader
        icon={FileText}
        title="Admin audit log"
        subtitle="Recorded administrative changes and the account that performed them."
      />
      {!safeRows.length ? (
        <BlankState
          icon={FileText}
          title="No administrative actions recorded"
        />
      ) : (
        <DataTable
          headers={['Administrator', 'Action', 'Target', 'Details', 'Time']}
        >
          {safeRows.map((row, index) => {
            // Older audit records may not contain an action field. Keep the
            // activity page resilient instead of crashing the entire dashboard.
            const action =
              typeof row?.action === 'string' && row.action.trim()
                ? row.action.replaceAll('_', ' ')
                : 'Legacy / unknown action';
            return (
              <tr key={row?._id || `audit-${index}`}>
                <td>{row?.admin || 'Administrator'}</td>
                <td>
                  <b>{action}</b>
                </td>
                <td>
                  {row?.targetType || '—'}
                  <span className="block text-xs text-[#82958A]">
                    {row?.targetId || '—'}
                  </span>
                </td>
                <td>
                  <span className="text-xs text-[#6D8075]">
                    {JSON.stringify(row?.details || {})}
                  </span>
                </td>
                <td>
                  {row?.createdAt &&
                  !Number.isNaN(new Date(row.createdAt).getTime())
                    ? new Date(row.createdAt).toLocaleString()
                    : '—'}
                </td>
              </tr>
            );
          })}
        </DataTable>
      )}
    </Surface>
  );
}
