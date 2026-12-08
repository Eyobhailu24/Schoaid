import { z } from 'zod';
import { locale } from '../catalog/schemas.ts';
import { helpInput } from '../content/schemas.ts';
export const id = z.uuid();
export const staff = 'staff.enter';
export const chatInput = z.object({ question: z.string().trim().min(3).max(400), locale });
export const publishHelpInput = helpInput.partial({slug:true});
