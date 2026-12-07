import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

export function valid<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new HTTPException(400, { message: result.error.issues[0]?.message ?? 'Check the submitted values.' });
  return result.data;
}

export async function body<T extends z.ZodType>(c: Context, schema: T) {
  return valid(schema, await c.req.json().catch(() => null));
}
