import { z } from 'zod';
import { locale } from '../catalog/schemas.ts';
import { helpInput } from '../content/schemas.ts';
import { destination } from '../knowledge/destinations.ts';
export const id = z.uuid();
export const staff = 'staff.enter';
export const chatContext=z.object({page:destination.optional(),roadmap:z.object({applicationId:z.uuid(),stepId:z.uuid()}).optional(),history:z.array(z.object({role:z.enum(['user','assistant']),text:z.string().trim().max(1800)})).max(8).default([])});
export const chatInput = z.object({ question: z.string().trim().min(3).max(400), locale,context:chatContext.optional() });
export const publishHelpInput = helpInput.partial({slug:true});
