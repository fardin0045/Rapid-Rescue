import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { Hospital } from '../models/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/hospitals-bd.json');
const mongoURI = process.env.MONGODB_URI;
if (!mongoURI) throw new Error('MONGODB_URI is required in the root .env');
if (mongoURI.startsWith('mongodb+srv://')) dns.setServers(['1.1.1.1', '1.0.0.1']);
try {
  const data = JSON.parse(await fs.readFile(root, 'utf8'));
  if (data.license !== 'ODbL 1.0') throw new Error('Source license did not match expected OSM source');
  await mongoose.connect(mongoURI);
  await Hospital.init();
  let updated = 0;
  const records = data.records.filter(r => r.sourceId && r.name && r.location?.coordinates?.length === 2);
  for (let i = 0; i < records.length; i += 150) {
    const batch = records.slice(i, i + 150).map(r => ({ updateOne: {
      filter: { sourceId: r.sourceId },
      update: { $set: {
        name: r.name, nameLocal: r.nameLocal || r.name, banglaName: r.banglaName || null,
        location: r.location, sourceId: r.sourceId, district: r.district || '',
        address: r.address || '', contact: r.contact || '', website: r.website || '',
        source: r.source, sourceUrl: r.sourceUrl, license: r.license,
        verificationState: r.verificationState, demo: false,
        facilities: r.facilities || 'Emergency capacity and acceptance are unverified',
        sourceUpdatedAt: r.sourceUpdatedAt ? new Date(r.sourceUpdatedAt) : null,
        retrievedAt: r.retrievedAt ? new Date(r.retrievedAt) : null,
      } }, upsert: true,
    }}));
    const result = await Hospital.bulkWrite(batch, { ordered: false });
    updated += result.upsertedCount + result.modifiedCount;
  }
  console.log(`Imported/updated ${updated} hospital records. Total source entries: ${records.length}.`);
  console.log('Source: OpenStreetMap contributors (ODbL 1.0). Locations are not clinically verified.');
} finally { await mongoose.disconnect(); }
