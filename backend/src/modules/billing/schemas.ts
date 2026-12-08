import { z } from 'zod';
export const id = z.uuid();
export const marketLocale = z.enum(['en', 'am']);
export const staff = 'staff.enter';
export const ownBilling = 'billing.manage_own';
export const orderInput = z.object({
    key: id,
    channel: z.enum(['direct', 'manual']),
    locale: marketLocale,
    priceCode: z.string().max(40).optional(),
});
export const proofInput = z
    .object({
    reference: z.string().trim().min(5).max(100).optional(),
    fileId: id.optional(),
})
    .refine(({ reference, fileId }) => Boolean(reference || fileId), 'Add the transaction reference or receipt.');
export const adjustment = z.object({
    orderId: z.uuid(),
    kind: z.enum(['refund', 'reversal']),
    reference: z.string().trim().min(5).max(160),
    note: z.string().trim().min(8).max(800),
    confirmed: z.literal(true),
});
export const reconciliation = z.object({
    resolution: z.string().trim().min(8).max(1000),
});
