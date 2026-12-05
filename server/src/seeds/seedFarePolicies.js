import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { PlatformFarePolicy } from '../models/PlatformFarePolicy.js';

const mongoURI = process.env.MONGODB_URI;
if (!mongoURI) throw new Error('MONGODB_URI is required in the root .env');
if (mongoURI.startsWith('mongodb+srv://')) dns.setServers(['1.1.1.1', '1.0.0.1']);

function paisa(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer in paisa`);
  }
  return value;
}

const commissionRateBps = paisa('FARE_COMMISSION_RATE_BPS', 1000);
if (commissionRateBps > 10_000) {
  throw new Error('FARE_COMMISSION_RATE_BPS cannot exceed 10000 (100%)');
}

const policies = [
  {
    ambulanceType: 'basic',
    baseFarePaisa: paisa('FARE_BASIC_BASE_PAISE', 30_000),
    perKmPaisa: paisa('FARE_BASIC_PER_KM_PAISE', 2_500),
    minimumFarePaisa: paisa('FARE_BASIC_MINIMUM_PAISE', 30_000),
  },
  {
    ambulanceType: 'advanced',
    baseFarePaisa: paisa('FARE_ADVANCED_BASE_PAISE', 50_000),
    perKmPaisa: paisa('FARE_ADVANCED_PER_KM_PAISE', 4_000),
    minimumFarePaisa: paisa('FARE_ADVANCED_MINIMUM_PAISE', 50_000),
  },
];

try {
  await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 15_000 });
  await PlatformFarePolicy.init();

  for (const policy of policies) {
    const values = {
      ...policy,
      currency: 'BDT',
      waitingPerMinutePaisa: paisa('FARE_WAITING_PER_MINUTE_PAISE', 0),
      commissionRateBps,
      effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
      effectiveTo: null,
      active: true,
    };
    const existing = await PlatformFarePolicy.findOne({
      ambulanceType: policy.ambulanceType,
      active: true,
    });

    if (!existing) {
      await PlatformFarePolicy.create({ ...values, version: 1 });
      console.log(`Created ${policy.ambulanceType} fare policy.`);
      continue;
    }

    const changed = Object.entries(values).some(([key, value]) => {
      const current = existing[key];
      if (current instanceof Date && value instanceof Date) return current.getTime() !== value.getTime();
      return current !== value;
    });

    if (changed) {
      existing.set({ ...values, version: (existing.version || 1) + 1 });
      await existing.save();
      console.log(`Updated ${policy.ambulanceType} fare policy to version ${existing.version}.`);
    } else {
      console.log(`${policy.ambulanceType} fare policy is already up to date (v${existing.version}).`);
    }
  }

  console.log(`Platform fare policies ready. Commission: ${commissionRateBps / 100}%`);
  console.log('Starter rates are configurable examples. Confirm the actual tariff before real-world use.');
} finally {
  await mongoose.disconnect();
}
