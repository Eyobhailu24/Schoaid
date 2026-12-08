import { sql } from 'drizzle-orm';
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { db } from '../db/client.ts';
import { auth } from '../modules/auth/service.ts';
export async function requireUser(c: Context, ...permissions: string[]) {
    c.header('Cache-Control', 'private, no-store');
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session)
        throw new HTTPException(401, { message: 'Sign in to continue.' });
    if ((await db.execute(sql `SELECT 1 FROM app.user_controls WHERE user_id=${session.user.id} AND status<>'active'`)).rows.length)
        throw new HTTPException(403, { message: 'This account is suspended or closed.' });
    if (permissions.length) {
        const result = await db.execute<{
            allowed: boolean;
        }>(sql `
      SELECT bool_and(app.has_permission(${session.user.id}, p.code)) AS allowed
      FROM unnest(ARRAY[${sql.join(permissions.map((permission) => sql `${permission}`), sql `, `)}]::text[]) AS p(code)
    `);
        if (!result.rows[0]?.allowed)
            throw new HTTPException(403, { message: 'You do not have access to this action.' });
    }
    return session.user;
}
