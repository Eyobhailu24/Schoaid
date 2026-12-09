import { z } from 'zod';
import { destination } from './destinations.ts';
export const knowledgeSettingsInput=z.object({ generationEnabled:z.boolean(), dailyLimit:z.number().int().min(1).max(10000) });
export const playgroundInput=z.object({question:z.string().trim().min(3).max(400),locale:z.enum(['en','am']),generate:z.boolean().default(false),page:destination.optional()});
