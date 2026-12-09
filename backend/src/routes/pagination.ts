import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.ts';

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PageQuery = z.infer<typeof pageQuery>;
export const pageResponse = z.object({
  items: z.array(z.unknown()), total:z.number().int().nonnegative(),
  page:z.number().int().positive(), pageSize:z.number().int().min(1).max(100), hasNext:z.boolean(),
});

// Callers supply a fixed, deterministic order, including a unique tie breaker.
export async function paginate<T extends Record<string, unknown> = Record<string, unknown>>(source: SQL, query: PageQuery, order: SQL) {
  const [items, count] = await Promise.all([
    db.execute<T>(sql`WITH records AS (${source}) SELECT * FROM records ORDER BY ${order} LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`),
    db.execute<{ total: number }>(sql`WITH records AS (${source}) SELECT count(*)::int AS total FROM records`),
  ]);
  const total = count.rows[0].total;
  return { items: items.rows, total, page: query.page, pageSize: query.pageSize, hasNext: query.page * query.pageSize < total };
}
