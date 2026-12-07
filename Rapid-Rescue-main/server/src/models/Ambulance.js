import { model, ref, enumeration, point, Schema } from './shared.js';

export const Ambulance = model('Ambulance', {
  providerId: ref('Provider'),
  vehicleCode: {
    type: String,
    unique: true,
    required: true,
  },
  type: enumeration('basic advanced demo', 'basic'),
  serviceStatus: enumeration('ready maintenance inactive', 'ready'),
  demo: {
    type: Boolean,
    default: false,
  },
  guard: {
    type: Number,
    default: 0,
  },
});
