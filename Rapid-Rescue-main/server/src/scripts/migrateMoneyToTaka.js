import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { PlatformFarePolicy, FareQuote, Invoice, Payment, ProviderLedger, AdminAuditLog } from '../models/index.js';
import { createTakaMigrationPatch } from '../services/takaMigration.js';

/** Explicit, dry-run-by-default migration. Back up Atlas and stop all writers first. */
const applying = process.argv.includes('--apply');
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI missing; load the existing root .env');
if (uri.startsWith('mongodb+srv://')) dns.setServers(['1.1.1.1', '1.0.0.1']);
const models = [PlatformFarePolicy, FareQuote, Invoice, Payment, ProviderLedger, AdminAuditLog];

await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
try {
  const operations = [];
  // Validate the full write set first so conflicting fields cannot be overlooked.
  for (const model of models) {
    const collection = model.collection;
    const changes = [];
    for await (const doc of collection.find({})) {
      const update = createTakaMigrationPatch(doc);
      if (update) changes.push({ updateOne: { filter: { _id: doc._id }, update } });
    }
    console.log(`${model.modelName}: ${changes.length} document(s) require monetary-field migration`);
    operations.push({ collection, changes });
  }
  if (!applying) {
    console.log('DRY RUN: Database unchanged. Back up Atlas, stop API writes, then run with --apply.');
  } else {
    console.log('APPLY MODE: updating financial fields. Atlas backup and stopped writers are REQUIRED.');
    for (const { collection, changes } of operations) {
      for (let i = 0; i < changes.length; i += 100) {
        await collection.bulkWrite(changes.slice(i, i + 100), { ordered: true });
      }
    }
    console.log('Migration complete. Rerun without --apply and confirm all counts are zero.');
  }
} finally {
  await mongoose.disconnect();
}
