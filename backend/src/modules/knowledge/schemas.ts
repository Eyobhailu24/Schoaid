import { z } from 'zod';
export const knowledgeSettingsInput=z.object({ generationEnabled:z.boolean(), dailyLimit:z.number().int().min(1).max(10000) });
export const playgroundInput=z.object({question:z.string().trim().min(2).max(600),locale:z.enum(['en','am']),generate:z.boolean().default(false)});
