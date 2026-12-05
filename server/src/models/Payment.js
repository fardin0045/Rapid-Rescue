import { model, ref, enumeration, Schema } from './shared.js';

export const Payment = model('Payment', {
  invoiceId: ref('Invoice'),
  emergencyId: ref('Emergency'),
  assignmentId: ref('Assignment'),
  reporterId: ref('User'),
  driverId: ref('Driver'),
  providerId: ref('Provider'),
  method: enumeration('CASH SSLCOMMERZ', 'CASH'),
  status: enumeration('INITIATED AWAITING_CASH PAID FAILED CANCELLED REFUNDED', 'INITIATED'),
  amountPaisa: { type: Number, required: true, min: 1 },
  currency: enumeration('BDT', 'BDT'),
  transactionId: { type: String, required: true, unique: true },
  gatewaySessionKey: String,
  gatewayValidationId: String,
  gatewayStatus: String,
  gatewayBankTransactionId: String,
  gatewayCardType: String,
  failureReason: { type: String, default: '', maxlength: 500 },
  initiatedAt: { type: Date, default: Date.now },
  paidAt: Date,
  expiresAt: Date,
  metadata: { type: Schema.Types.Mixed, default: {} },
}, [
  [{ invoiceId: 1, createdAt: -1 }, {}],
  [{ reporterId: 1, createdAt: -1 }, {}],
  [{ providerId: 1, createdAt: -1 }, {}],
]);
