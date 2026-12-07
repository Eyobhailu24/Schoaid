import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';

export async function currentAccess(userId: string, feature?: string) {
  return (await db.execute<{ active: boolean; endsAt: string | null }>(sql`
    SELECT count(*) > 0 AS active,max(g.ends_at)::text AS "endsAt"
    FROM app.plan_access_grants g WHERE user_id=${userId} AND revoked_at IS NULL
      AND starts_at <= now() AND ends_at > now()
      AND (${feature ?? null}::text IS NULL OR EXISTS(
        SELECT 1 FROM app.plan_features f WHERE f.plan_code=g.plan_code AND f.feature_code=${feature ?? null}
      ))
  `)).rows[0];
}

export async function requireFeature(userId: string, feature: string) {
  if (!(await currentAccess(userId, feature)).active) throw new HTTPException(403, { message: 'Premium access is required.' });
}
