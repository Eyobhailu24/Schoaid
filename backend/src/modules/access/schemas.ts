import { z } from 'zod';
export const roleCode = z
  .string()
  .min(2)
  .max(40)
  .regex(/^[a-z][a-z0-9_]*$/);
export const roleInput = z.object({
  description: z.string().trim().max(320).default(''),
  code: roleCode,
  name: z.string().trim().min(2).max(80),
  permissions: z.array(z.string().max(100)).max(100),
});
export const templateInput = roleInput.extend({
  description: z.string().trim().max(320).default(''),
});
export const createRoleInput = roleInput.omit({
  code: true,
});
export const createTemplateInput = templateInput.omit({
  code: true,
});
export const assignmentInput = z.object({
  email: z.email().max(254),
  role: roleCode,
  assign: z.boolean(),
});
