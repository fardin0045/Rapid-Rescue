export { User } from './User.js';
export { Session } from './Session.js';
export { Provider } from './Provider.js';
export { Ambulance } from './Ambulance.js';
export { Driver } from './Driver.js';
export { DriverPayroll } from './DriverPayroll.js';
export { Emergency, states } from './Emergency.js';
export { DispatchOffer } from './DispatchOffer.js';
export { Assignment } from './Assignment.js';
export { IncidentEvent } from './IncidentEvent.js';
export { LocationSample } from './LocationSample.js';
export { Hospital } from './Hospital.js';
export { TrackingSession } from './TrackingSession.js';
export { PlatformFarePolicy } from './PlatformFarePolicy.js';
export { FareQuote } from './FareQuote.js';
export { Invoice } from './Invoice.js';
export { Payment } from './Payment.js';
export { ProviderLedger } from './ProviderLedger.js';
export { SettlementTransfer } from './SettlementTransfer.js';
export { AdminAuditLog } from './AdminAuditLog.js';

import mongoose from 'mongoose';

// Initialize Mongoose collections and indexes
export async function initModels() {
  for (const m of Object.values(mongoose.models)) {
    await m.init();
  }
}
