import { model, ref, enumeration } from './shared.js';

// One transfer attempt against an invoice ledger entry. Amounts are integer paisa
// internally; no transfer is credited until it has been verified/recorded.
export const SettlementTransfer = model('SettlementTransfer', {
  providerId: ref('Provider'),
  ledgerId: ref('ProviderLedger'),
  direction: enumeration('PROVIDER_OWES_PLATFORM PLATFORM_OWES_PROVIDER', 'PROVIDER_OWES_PLATFORM'),
  amountUnits: { type: Number, required: true, min: 1 },
  method: enumeration('BKASH BANK CASH OTHER', 'BANK'),
  reference: { type: String, required: true, trim: true, maxlength: 120 },
  note: { type: String, default: '', maxlength: 500 },
  status: enumeration('PENDING CONFIRMED REJECTED', 'PENDING'),
  createdBy: ref('User'),
  reviewedBy: ref('User', false),
  reviewedAt: Date,
  reviewNote: { type: String, default: '', maxlength: 500 },
}, [
  [{ providerId: 1, createdAt: -1 }, {}],
  [{ status: 1, createdAt: -1 }, {}],
  // Only one pending claim per invoice at a time; subsequent partial payments allowed.
  [{ ledgerId: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'PENDING' } }],
  [{ ledgerId: 1, reference: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'CONFIRMED' } }],
]);
