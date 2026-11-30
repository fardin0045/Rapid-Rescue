import { z } from 'zod';
import { coordinate } from '../services/domain.js';

export const driverGpsSchema = coordinate.extend({
  accuracyMeters: z.number().finite().min(0).max(200),
  locationTimestamp: z.iso.datetime(),
}).strict();

export const driverAvailabilitySchema = z.object({
  availability: z.enum(['available', 'offline']),
}).strict();

export const tripStatusSchema = z.object({
  status: z.enum(['EN_ROUTE', 'ARRIVED', 'TRANSPORTING', 'COMPLETED']),
}).strict();
