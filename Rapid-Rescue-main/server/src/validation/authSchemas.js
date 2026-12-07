import { z } from 'zod';

export const registrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(150),
  password: z.string().min(10).max(100),
  role: z.enum(["reporter", "provider"]).default("reporter"),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(100),
});

