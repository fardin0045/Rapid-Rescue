import { model, ref, enumeration } from './shared.js';

// One immutable accounting row per paid invoice. Direction describes who owes whom.
export const ProviderLedger = model('ProviderLedger', {
  providerId: ref('Provider'),
  invoiceId: { ...ref('Invoice'), unique: true },
  assignmentId: ref('Assignment'),
  paymentId: ref('Payment'),
  collectionMethod: enumeration('CASH SSLCOMMERZ', 'CASH'),
  settlementDirection: enumeration('PROVIDER_OWES_PLATFORM PLATFORM_OWES_PROVIDER', 'PROVIDER_OWES_PLATFORM'),
  grossTaka: { type: Number, required: true, min: 0 },
  platformCommissionTaka: { type: Number, required: true, min: 0 },
  providerNetTaka: { type: Number, required: true, min: 0 },
  settlementStatus: enumeration('OPEN SETTLED', 'OPEN'),
  settledUnits: { type: Number, default: 0, min: 0 },
  settlementReference: { type: String, default: '', maxlength: 120 },
  settledAt: Date,
  note: { type: String, default: '', maxlength: 500 },
}, [
  [{ providerId: 1, settlementStatus: 1, createdAt: -1 }, {}],
]);
