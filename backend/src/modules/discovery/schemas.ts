import { z } from 'zod';
import { createListingInput } from '../catalog/schemas.ts';
export const id = z.uuid();
export const https = z.url({ protocol: /^https$/ }).max(1000);
export const staff = 'staff.enter';
export const sourceInput = z.object({ label: z.string().min(2).max(160), url: https, enabled: z.boolean() });
export const candidateInput = z.object({ draft: createListingInput.optional() });
