import { z } from 'zod';

export const databaseUrl = z.string().min(1, 'Set DATABASE_URL in backend/.env').parse(process.env.DATABASE_URL);

export function serverEnv() {
  if (process.env.DISCOVERY_INTERVAL_DAYS?.trim() && !['7', '14'].includes(process.env.DISCOVERY_INTERVAL_DAYS.trim())) {
    throw new Error('DISCOVERY_INTERVAL_DAYS must be 7 or 14.');
  }
  if (process.env.AWS_MODE?.trim() && !['true','false'].includes(process.env.AWS_MODE.trim())) {
    throw new Error('AWS_MODE must be true or false.');
  }
  return z.object({
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
  }).parse(process.env);
}

export const emailPasswordEnabled = process.env.EMAIL_PASSWORD_LOGIN === 'true' ||
  (process.env.NODE_ENV !== 'production' && process.env.EMAIL_PASSWORD_LOGIN !== 'false');
