import { z } from 'zod';
export const id = z.uuid();
export const staff = 'staff.enter';
export const statement = z.object({
    reference: z.string().trim().min(5).max(80).regex(/^[A-Za-z0-9_-]+$/),
    amount: z.number().int().positive().max(100000000), paidAt: z.iso.datetime({ offset: true }), evidence: z.string().trim().min(4).max(180)
});
export const decisionInput = z.object({ decision: z.enum(['approve', 'reject', 'request_new_proof']), note: z.string().trim().min(3).max(800),
    evidence: statement.optional() }).refine((item) => item.decision !== 'approve' || Boolean(item.evidence), 'Enter the matched merchant transaction.');
