import { model, ref, Schema } from './shared.js';

const payrollPayment = new Schema({
  amountTaka: { type: Number, required: true, min: 1 },
  method: { type: String, required: true, enum: ['cash', 'bkash', 'bank'] },
  reference: { type: String, trim: true, maxlength: 120, default: '' },
  paidAt: { type: Date, required: true, default: Date.now },
  recordedBy: ref('User'),
  confirmation: { type: String, enum: ['pending', 'confirmed', 'disputed'], default: 'pending' },
  confirmedAt: Date,
  disputeReason: { type: String, maxlength: 300, default: '' },
}, { _id: true });

export const DriverPayroll = model('DriverPayroll', {
  providerId: ref('Provider'),
  driverId: ref('Driver'),
  month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  salaryTaka: { type: Number, required: true, min: 1 },
  payments: { type: [payrollPayment], default: [] },
}, [[{ driverId: 1, month: 1 }, { unique: true }], [{ providerId: 1, month: -1 }, {}]]);
