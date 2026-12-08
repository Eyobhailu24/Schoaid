import { z } from 'zod';
export const userId = z.string().min(1).max(128);
export const createUserInput = z.object({ name: z.string().trim().min(2).max(100), email: z.email().max(254), password: z.string().min(10).max(128) });
export const updateUserInput = z.object({ name: z.string().trim().min(2).max(100), email: z.email().max(254) });
export const userActionInput = z.object({ action: z.enum(['suspend', 'reactivate', 'revoke-sessions', 'delete']), confirmed: z.literal(true) });
export const lookupInput = z.object({ email: z.email().max(254) });
export const closure = z.object({ confirm: z.literal(true) });
