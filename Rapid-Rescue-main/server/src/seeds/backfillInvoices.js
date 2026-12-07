import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { Assignment, IncidentEvent, initModels } from '../models/index.js';
import { createInvoiceForCompletedAssignment } from '../services/invoiceService.js';

const mongoURI = process.env.MONGODB_URI;
if (!mongoURI) throw new Error('MONGODB_URI is required in the root .env');
if (mongoURI.startsWith('mongodb+srv://')) dns.setServers(['1.1.1.1', '1.0.0.1']);

try {
  await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 15000 });
  await initModels();
  const assignments = await Assignment.find({ status: 'COMPLETED', $or: [{ invoiceId: null }, { invoiceId: { $exists: false } }] })
    .select('_id').sort({ completedAt: 1 }).lean();
  let linked = 0;
  for (const row of assignments) {
    let wasLinked = false;
    await mongoose.connection.transaction(async session => {
      const assignment = await Assignment.findById(row._id).session(session);
      if (!assignment || assignment.status !== 'COMPLETED' || assignment.invoiceId) return;
      const invoice = await createInvoiceForCompletedAssignment(assignment, session);
      assignment.invoiceId = invoice._id;
      await assignment.save({ session });
      await IncidentEvent.create([{
        emergencyId: assignment.emergencyId,
        eventType: invoice.invoiceStatus === 'ISSUED' ? 'INVOICE_ISSUED' : 'INVOICE_REVIEW_REQUIRED',
        metadata: { invoiceId: String(invoice._id), invoiceNumber: invoice.invoiceNumber, backfilled: true },
      }], { session });
      wasLinked = true;
    });
    if (wasLinked) linked += 1;
  }
  console.log(`Invoice backfill complete. Linked ${linked} completed trip(s).`);
  console.log('Trips without a valid fare quote receive NEEDS_REVIEW invoices for administrator review.');
} finally {
  await mongoose.disconnect();
}
