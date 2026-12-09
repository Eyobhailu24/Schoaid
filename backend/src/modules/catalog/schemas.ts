import { z } from 'zod';
export const locale = z.enum(['en', 'am']).default('en');
export const cycleId = z.uuid();
const country = z.string().regex(/^[A-Z]{2}$/);
const funding = z.enum(['full', 'partial', 'unknown']);
const degree = z.enum(['bachelor', 'master', 'doctorate']);
const https = z.url({ protocol: /^https$/ }).max(700);
const translation = z.object({
    title: z.string().trim().min(2).max(160),
    summary: z.string().trim().min(8).max(1400),
    fundingDetails: z.string().trim().min(2).max(1000),
    eligibility: z.string().trim().min(2).max(1600),
});
const listingFields = z.object({
    slug: z.string().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    providerName: z.string().trim().min(2).max(160),
    country,
    cycle: z.string().trim().min(2).max(45),
    funding,
    degrees: z.array(degree).min(1).max(3),
    officialUrl: https,
    applicationUrl: https.optional(),
    opensOn: z.iso.date().optional(),
    deadline: z.iso.date().optional(),
    closed: z.boolean().default(false),
    eligibilityRules: z.object({
        citizenships: z.array(country).max(40).optional(),
        education: z.array(z.enum(['secondary', 'bachelor', 'master', 'doctorate'])).max(4).optional(),
        english: z.object({ test: z.enum(['IELTS', 'TOEFL', 'DUOLINGO', 'PTE', 'CAMBRIDGE']), score: z.number().min(0).max(250) }).optional(),
    }).optional(),
    en: translation,
    am: translation.optional(),
});
const validDates=(v:{opensOn?:string;deadline?:string})=>!v.opensOn||!v.deadline||v.opensOn<=v.deadline;
export const listingInput=listingFields.refine(validDates,{message:'The closing date must follow the opening date.'});
export const createListingInput=listingFields.omit({slug:true}).refine(validDates,{message:'The closing date must follow the opening date.'});
export const filters = z.object({
    locale,
    q: z.string().trim().max(100).default(''),
    funding: funding.optional(),
    degree: degree.optional(),
    country: country.optional(),
    status: z.enum(['open', 'upcoming', 'closed', 'check-source']).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(12),
});
export type ListingInput = z.infer<typeof listingInput>;
export type CatalogFilters = z.infer<typeof filters>;
export const publishInput = z.object({ verified: z.literal(true) });
export const deadlineInput = z.object({ date: z.iso.date(), url: z.url({ protocol: /^https$/ }).max(700), verified: z.literal(true) });
