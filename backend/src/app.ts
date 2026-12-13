import { APIError } from 'better-auth/api';
import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { emailPasswordEnabled,serverEnv } from './config/env.ts';
import { db } from './db/client.ts';
import { emailEnabled } from './integrations/email.ts';
import { telebirrNotification } from './integrations/telebirr.ts';
import { auth } from './modules/auth/service.ts';
import { trustedWebOrigins } from './modules/auth/origins.ts';
import { telegramEnabled } from './modules/auth/telegram.ts';
import { reconcileTelebirr } from './modules/billing/service.ts';
import { v1 } from './routes/v1.ts';
const origins = trustedWebOrigins();
export const app = new Hono();
app.get('/health', (c) => c.json({ status: 'ok' }));
app.get('/api/v1/auth-providers', (c) => c.json({
    emailPassword: emailPasswordEnabled,
    emailOtp: emailEnabled(),
    google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    apple:Boolean(process.env.APPLE_SIGN_IN_CLIENT_ID?.trim()&&process.env.APPLE_SIGN_IN_CLIENT_SECRET?.trim()),
    facebook: Boolean(process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET),
    telegram: telegramEnabled,
}));
app.use('/api/*', bodyLimit({ maxSize: 256000, onError: (c) => c.json({ error: 'Request is too large.' }, 413) }));
app.all('/api/auth/*', async (c) => {
    c.header('Cache-Control', 'private, no-store');
    if (!c.req.path.endsWith('/sign-out')) {
        const session = await auth.api.getSession({ headers: c.req.raw.headers });
        if (session && (await db.execute(sql `SELECT 1 FROM app.user_controls WHERE user_id=${session.user.id} AND status<>'active'`)).rows.length)
            return c.json({ error: 'This account is suspended or closed.' }, 403);
    }
    return auth.handler(c.req.raw);
});
app.post('/api/v1/webhooks/telebirr', async (c) => {
    const content = c.req.header('content-type') || '';
    const raw = content.includes('application/json') ? await c.req.json() : await c.req.parseBody();
    const ref = telebirrNotification(raw);
    await reconcileTelebirr(ref);
    return c.text('success');
});
app.use('/api/v1/*', async (c, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && !['/api/v1/webhooks/apple-store','/api/v1/webhooks/google-play'].includes(c.req.path) && ![...origins, 'escholar://'].includes(c.req.header('origin') || '')) {
        return c.json({ error: 'Request origin is invalid.' }, 403);
    }
    await next();
});
app.use('/api/v1/*', async (c, next) => {
    await next();
    if (c.req.method === 'GET' && c.res.status === 200 && (/^\/api\/v1\/scholarships(?:\/[a-f0-9-]{36})?$/.test(c.req.path) ||
        ['/api/v1/guides', '/api/v1/help/articles'].includes(c.req.path)))
        c.header('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=60');
});
app.route('/api/v1', v1);
app.onError((error, c) => {
    if (error instanceof HTTPException)
        return c.json({ error: error.message }, error.status);
    if (error instanceof APIError)
        return c.json({ error: error.body?.message ?? 'Check the submitted account details.' }, error.statusCode as ContentfulStatusCode);
    let cause: unknown = error;
    for (let depth = 0; depth < 4 && cause && typeof cause === 'object'; depth++) {
        const databaseError = cause as {
            code?: string;
            cause?: unknown;
        };
        if (databaseError.code === '23505')
            return c.json({ error: 'A record with these details already exists.' }, 409);
        if (databaseError.code === '23503')
            return c.json({ error: 'This record has related data. Reassign or archive it first.' }, 409);
        if (databaseError.code === '23514')
            return c.json({ error: 'Check the submitted values.' }, 400);
        cause = databaseError.cause;
    }
    console.error('API request failed', c.req.method, c.req.path, error.name);
    return c.json({ error: 'Something went wrong. Try again.' }, 500);
});
