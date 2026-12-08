import { sql,type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.ts';
export const listQuery = z.object({
    q: z.string().trim().max(150).default(''), sort: z.string().max(40).default('name'), direction: z.enum(['asc', 'desc']).default('asc'),
    page: z.coerce.number().int().min(1).max(100000).default(1), pageSize: z.coerce.number().int().min(1).max(100).default(20), status: z.string().max(60).default('')
});
export type ListQuery = z.infer<typeof listQuery>;
export async function listPage(source: SQL, query: ListQuery, sorts: string[], search: string[], statusColumn?: string) {
    const sort = sorts.includes(query.sort) ? query.sort : sorts[0];
    const pattern = '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%';
    const conditions: SQL[] = [];
    if (query.q)
        conditions.push(sql `(${sql.join(search.map(key => sql `${sql.identifier(key)}::text ILIKE ${pattern}`), sql ` OR `)})`);
    if (query.status && statusColumn)
        conditions.push(sql `${sql.identifier(statusColumn)}::text=${query.status}`);
    const where = conditions.length ? sql `WHERE ${sql.join(conditions, sql ` AND `)}` : sql ``;
    const [items, count] = await Promise.all([
        db.execute(sql `WITH records AS (${source}) SELECT * FROM records ${where} ORDER BY ${sql.identifier(sort)} ${query.direction === 'desc' ? sql `DESC` : sql `ASC`} NULLS LAST,${sql.identifier('id')} ASC LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`),
        db.execute<{
            total: number;
        }>(sql `WITH records AS (${source}) SELECT count(*)::int AS total FROM records ${where}`),
    ]);
    return {
        items: items.rows, total: count.rows[0].total, page: query.page, pageSize: query.pageSize
    };
}
