import { z } from 'zod';
import { guideInput } from '../content/schemas.ts';
export const id = z.uuid();
export const slug = z.string().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const staff = 'staff.enter';
export const publishGuideInput = guideInput.partial({slug:true});
