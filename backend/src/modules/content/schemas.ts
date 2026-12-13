import { z } from 'zod';
import { attachment } from '../roadmaps/schemas.ts';
const slug = z.string().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const locale = z.enum(['en', 'am']);
const https = z.url({ protocol: /^https$/ }).max(1000);
export const helpInput = z.object({
    slug, locale, title: z.string().trim().min(3).max(150), answer: z.string().trim().min(10).max(2000), keywords: z.string().max(400).default('')
});
export const guideInput = z.object({
    slug, locale, title: z.string().trim().min(3).max(150), level: z.enum(['free', 'premium']),
    cycleId: z.uuid().nullable().optional(), sources: z.array(https).max(8), steps: z.array(z.object({
        title: z.string().min(2).max(160), instructions: z.string().min(2).max(2500), field: z.string().max(120).optional(),
        example: z.string().max(2000).optional(), url: https.optional(), media: z.array(attachment).max(12).default([]),
    })).min(1).max(20)
});
export const contentDraft = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('help'), content: helpInput }), z.object({ kind: z.literal('guide'), content: guideInput }),
]);
export const createContentDraft=z.discriminatedUnion('kind',[
    z.object({kind:z.literal('help'),content:helpInput.omit({slug:true})}),
    z.object({kind:z.literal('guide'),content:guideInput.omit({slug:true})}),
]);
export const contentQuery = z.object({
    kind: z.enum(['guide', 'help']), slug: z.string().min(2).max(120), locale: z.enum(['en', 'am']), revision: z.coerce.number().int().positive().optional()
});
export const archiveInput = contentQuery.omit({ revision: true });
