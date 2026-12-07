import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { emailPasswordEnabled, serverEnv } from './config/env.ts';
import { auth } from './modules/auth/service.ts';
import { v1 } from './routes/v1.ts';
import { services } from './routes/services.ts';
import { reconcileTelebirr } from './modules/billing/service.ts';
import { telebirrNotification } from './integrations/telebirr.ts';
import { emailEnabled } from './integrations/email.ts';
import { completion } from './routes/completion.ts';
import { telegramEnabled } from './modules/auth/telegram.ts';

const origin = new URL(serverEnv().BETTER_AUTH_URL).origin;
export const app = new Hono();

app.get('/health', (c) => c.json({ status: 'ok' }));
app.get('/api/v1/auth-providers', (c) => c.json({
  emailPassword: emailPasswordEnabled,
  emailOtp:emailEnabled(),
  google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  facebook: Boolean(process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET),
  telegram: telegramEnabled,
}));
app.use('/api/*', bodyLimit({ maxSize: 256_000, onError: (c) => c.json({ error: 'Request is too large.' }, 413) }));
app.all('/api/auth/*', (c) => auth.handler(c.req.raw));
app.post('/api/v1/webhooks/telebirr', async (c) => {
  const content = c.req.header('content-type') || '';
  const raw = content.includes('application/json') ? await c.req.json() : await c.req.parseBody();
  const ref = telebirrNotification(raw);
  await reconcileTelebirr(ref);
  return c.text('success');
});
app.use('/api/v1/*', async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && ![origin,'escholar://'].includes(c.req.header('origin') || '')) {
    return c.json({ error: 'Request origin is invalid.' }, 403);
  }
  await next();
});
app.use('/api/v1/*',async(c,next)=>{
 await next();
 if(c.req.method==='GET'&&c.res.status===200&&(
   /^\/api\/v1\/scholarships(?:\/[a-f0-9-]{36})?$/.test(c.req.path)||
   ['/api/v1/guides','/api/v1/help/articles'].includes(c.req.path)
 )) c.header('Cache-Control','public, max-age=0, s-maxage=60, stale-while-revalidate=60');
});
app.route('/api/v1', v1);
app.route('/api/v1', services);
app.route('/api/v1',completion);
app.onError((error, c) => {
  if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
  console.error('API request failed', c.req.method, c.req.path, error.name);
  return c.json({ error: 'Something went wrong. Try again.' }, 500);
});
