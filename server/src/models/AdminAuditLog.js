import { model, ref, Schema } from './shared.js';

export const AdminAuditLog = model('AdminAuditLog', {
  adminId: ref('User'),
  action: { type: String, required: true, maxlength: 100 },
  targetType: { type: String, required: true, maxlength: 80 },
  targetId: { type: String, required: true, maxlength: 80 },
  details: { type: Schema.Types.Mixed, default: {} },
  ipAddress: { type: String, default: '' },
});
