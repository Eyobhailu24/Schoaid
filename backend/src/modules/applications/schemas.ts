import { z } from 'zod';
import { cycleId,locale } from '../catalog/schemas.ts';
export const savedInput = z.object({ saved: z.boolean() });
export const appInput = z.object({ cycleId, locale });
export const taskInput = z.object({ complete: z.boolean() });
