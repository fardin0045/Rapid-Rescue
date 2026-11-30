import { model, ref, enumeration, point, Schema } from './shared.js';

export const IncidentEvent = model('IncidentEvent', {
  emergencyId: ref('Emergency', false),
  actorId: ref('User', false),
  eventType: {
    type: String,
    required: true,
  },
  metadata: Schema.Types.Mixed,
});

// Driver location history
