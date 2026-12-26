import { model, ref, enumeration, point, Schema } from './shared.js';

export const Provider = model('Provider', {
  ownerUserId: {
    ...ref('User'),
    unique: true,
  },
  name: {
    type: String,
    required: true,
  },
  district: String,
  contact: String,
  payoutMethod: { type: String, enum: ['', 'BANK', 'BKASH'], default: '' },
  payoutAccountName: { type: String, default: '', maxlength: 120 },
  payoutAccountNumber: { type: String, default: '', maxlength: 80 },
  demo: {
    type: Boolean,
    default: true,
  },
  status: enumeration('pending approved suspended', 'pending'),
  guard: {
    type: Number,
    default: 0,
  },
});

// Demo ambulance vehicles
