import { z } from 'zod';
export const id = z.uuid();
export const country = z.string().regex(/^[A-Z]{2}$/);
export const marketLocale = z.enum(['en', 'am']);
export const profileInput = z.object({
    locale: marketLocale, timeZone: z.string().max(80).refine((value) => {
        try {
            new Intl.DateTimeFormat('en', { timeZone: value });
            return true;
        }
        catch {
            return false;
        }
    }, 'Choose a valid timezone.'),
    residence: country.nullable(), education: z.enum(['secondary', 'bachelor', 'master', 'doctorate']).nullable(),
    citizenships: z.array(country).max(5), targets: z.array(z.enum(['bachelor', 'master', 'doctorate'])).max(3),
    fields: z.array(z.string().trim().min(1).max(60)).max(10), reminders: z.boolean(),
    tests: z.array(z.object({ code: z.enum(['IELTS', 'TOEFL', 'DUOLINGO', 'PTE', 'CAMBRIDGE']), score: z.number().min(0).max(250),
        takenOn: z.iso.date().nullable() })).max(10),
});
export const studyInput=profileInput.pick({residence:true,education:true,citizenships:true,targets:true,fields:true,tests:true}).strict();
export const preferencesInput=profileInput.pick({locale:true,timeZone:true,reminders:true}).strict();
