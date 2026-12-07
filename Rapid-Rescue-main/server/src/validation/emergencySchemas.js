import { z } from 'zod';
import { coordinate } from '../services/domain.js';

export const locationSchema = coordinate.extend({
  accuracyMeters: z.number().finite().min(0).max(100),
  locationTimestamp: z.iso.datetime(),
});

export const emergencySchema = coordinate.extend({
  accuracyMeters: z
    .number()
    .finite()
    .min(0)
    .max(100000)
    .nullable()
    .optional(),

  locationSource: z.enum([
    "device",
    "manual",
    "simulation",
  ]),

  locationRecordedAt: z.iso.datetime(),

  idempotencyKey: z.string().min(8).max(100),

  district: z.string().trim().max(120).optional(),
  preferredHospitalId: z.string().regex(/^[0-9a-f]{24}$/i).optional(),
});

export const detailsSchema = z.object({
  incidentType: z.string().trim().max(120).optional(),
  landmark: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const cancellationSchema = z.object({
  reason: z.string().trim().min(1).max(120),
});

