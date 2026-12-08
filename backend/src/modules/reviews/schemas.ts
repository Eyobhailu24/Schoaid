import { z } from 'zod';
export const id = z.uuid();
export const staff = 'staff.enter';
export const reviewInput = z.object({ kind: z.enum(['document', 'essay']), notes: z.string().trim().max(1500), fileId: id });
export const responseInput = z.object({ feedback: z.string().trim().min(6).max(5000).optional() });
