import dns from 'node:dns/promises';
import mongoose from 'mongoose';
import { PlatformFarePolicy } from '../models/PlatformFarePolicy.js';

const mongoURI = process.env.MONGODB_URI;
if (!mongoURI) throw new Error('MONGODB_URI is required in the root .env');
if (mongoURI.startsWith('mongodb+srv://'))
  dns.setServers(['1.1.1.1', '1.0.0.1']);

function readTakaRate(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    Math.abs(value * 100 - Math.round(value * 100)) > 1e-6
  ) {
    throw new Error(
      `${name} must be a non-negative Taka amount with at most two decimals`,
    );
  }
  return value;
}

const commissionRateBps = Number(process.env.FARE_COMMISSION_RATE_BPS ?? 1000);
if (!Number.isSafeInteger(commissionRateBps) || commissionRateBps < 0)
  throw new Error('FARE_COMMISSION_RATE_BPS must be a non-negative integer');
if (commissionRateBps > 10_000) {
  throw new Error('FARE_COMMISSION_RATE_BPS cannot exceed 10000 (100%)');
}

const policies = [
  {
    ambulanceType: 'basic',
    baseFareTaka: readTakaRate('FARE_BASIC_BASE_TAKA', 300),
    perKmTaka: readTakaRate('FARE_BASIC_PER_KM_TAKA', 25),
    minimumFareTaka: readTakaRate('FARE_BASIC_MINIMUM_TAKA', 300),
  },
  {
    ambulanceType: 'advanced',
    baseFareTaka: readTakaRate('FARE_ADVANCED_BASE_TAKA', 500),
    perKmTaka: readTakaRate('FARE_ADVANCED_PER_KM_TAKA', 40),
    minimumFareTaka: readTakaRate('FARE_ADVANCED_MINIMUM_TAKA', 500),
  },
];

try {
  await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 15_000 });
  await PlatformFarePolicy.init();

  for (const policy of policies) {
    const values = {
      ...policy,
      currency: 'BDT',
      waitingPerMinuteTaka: readTakaRate('FARE_WAITING_PER_MINUTE_TAKA', 0),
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
      if (current instanceof Date && value instanceof Date)
        return current.getTime() !== value.getTime();
      return current !== value;
    });

    if (changed) {
      existing.set({ ...values, version: (existing.version || 1) + 1 });
      await existing.save();
      console.log(
        `Updated ${policy.ambulanceType} fare policy to version ${existing.version}.`,
      );
    } else {
      console.log(
        `${policy.ambulanceType} fare policy is already up to date (v${existing.version}).`,
      );
    }
  }

  console.log(
    `Platform fare policies ready. Commission: ${commissionRateBps / 100}%`,
  );
  console.log(
    'Starter rates are configurable examples. Confirm the actual tariff before real-world use.',
  );
} finally {
  await mongoose.disconnect();
}
