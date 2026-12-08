import { z } from 'zod';
export const id = z.uuid();
export const ownBilling = 'billing.manage_own';
export const mime = z.enum(['image/png', 'image/jpeg', 'application/pdf']);
export const uploadInput = z.object({ purpose: z.enum(['payment_proof', 'premium_review']), mime, size: z.number().int().positive().max(10485760) });
