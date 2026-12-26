import { z } from 'zod';

export const ambulanceSchema = z.object({
  vehicleCode: z.string().trim().min(3).max(30)
    .regex(/^[a-zA-Z0-9-]+$/, 'Use letters, numbers, or hyphens only'),
  type: z.enum(['basic', 'advanced']),
}).strict();

export const ambulanceStatusSchema = z.object({
  serviceStatus: z.enum(['ready', 'maintenance', 'inactive']),
}).strict();

export const providerProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  district: z.string().trim().min(2).max(80),
  contact: z.string().trim().min(7).max(30),
  payoutMethod: z.enum(['', 'BANK', 'BKASH']).default(''),
  payoutAccountName: z.string().trim().max(120).default(''),
  payoutAccountNumber: z.string().trim().max(80).default(''),
}).strict();

export const driverRegistrationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().trim().toLowerCase().max(150),
  temporaryPassword: z.string().min(10).max(100),
  phone: z.string().trim().regex(
    /^(?:\+880|880|0)1[3-9][0-9]{8}$/,
    'Enter a valid Bangladesh mobile number',
  ),
  licenseNumber: z.string().trim().min(4).max(40),
  district: z.string().trim().min(2).max(80),
  ambulanceId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Choose an ambulance'),
  monthlySalaryTaka: z.number().int().min(0).max(10000000).default(0),
}).strict();

export const reassignmentSchema = z.object({
  ambulanceId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Choose an ambulance'),
  monthlySalaryTaka: z.number().int().min(0).max(10000000).default(0),
}).strict();
