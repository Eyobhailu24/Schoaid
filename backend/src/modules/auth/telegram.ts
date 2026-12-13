import { APIError, createAuthEndpoint, getSessionFromCtx } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import { sql } from 'drizzle-orm';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db/client.ts';
import { deliverEmail, emailEnabled } from '../../integrations/email.ts';
const clientId = process.env.TELEGRAM_CLIENT_ID?.trim();
const secret = process.env.TELEGRAM_CLIENT_SECRET?.trim();
const origin = new URL(process.env.BETTER_AUTH_URL || 'http://localhost:3000');
const issuer = 'https://oauth.telegram.org';
const callback = new URL('/api/auth/telegram/callback', origin).href;
const jwks = createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer), {
  timeoutDuration: 7000,
});
export const telegramEnabled = Boolean(clientId && secret);
const cookie = 'escholar.telegram';
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: origin.protocol === 'https:',
  path: '/api/auth/telegram',
  maxAge: 600,
};
const makeToken = () => randomBytes(32).toString('base64url');
const hash = (token: string) => createHash('sha256').update(token).digest('hex');
const otpHash = (token: string, code: string) =>
  createHmac('sha256', process.env.BETTER_AUTH_SECRET!)
    .update(token)
    .update(':')
    .update(code)
    .digest();
const invalid = () => new APIError('BAD_REQUEST', { message: 'Restart Telegram sign-in.' });
const audience = z.string().min(1).max(300);
type Flow = {
  verifier: string | null;
  subject: string | null;
  display_name: string | null;
  local_user_id: string | null;
  locale: 'en' | 'am';
  email: string | null;
  code_hash: string | null;
  attempts: number;
  native_challenge: string | null;
  native_link: boolean;
  native_session_id: string | null;
};
async function flow(token: string) {
  return (
    await db.execute<Flow>(
      sql`SELECT * FROM app.telegram_flows WHERE token_hash=${hash(token)} AND expires_at>now()`,
    )
  ).rows[0];
}
async function nativeHandoff(
  userId: string,
  challenge: string,
  locale: 'en' | 'am',
  nativeSessionId: string | null = null,
) {
  const code = makeToken();
  await db.execute(sql`INSERT INTO app.telegram_flows (token_hash,local_user_id,native_challenge,locale,native_session_id,expires_at)
    VALUES (${hash(code)},${userId},${challenge},${locale},${nativeSessionId},now()+interval '2 minutes')`);
  const url = new URL('escholar://telegram-complete');
  url.searchParams.set('code', code);
  return url.href;
}
export function telegramPlugins() {
  if (!telegramEnabled) return [];
  return [
    {
      id: 'escholar-telegram',
      endpoints: {
        telegramNativeLink: createAuthEndpoint(
          '/telegram/native-link/start',
          {
            method: 'POST',
            body: z.object({
              locale: z.enum(['en', 'am']),
              challenge: z.string().regex(/^[a-f0-9]{64}$/),
            }),
          },
          async (ctx) => {
            if (
              ctx.request?.headers.get('origin') !== 'escholar://' &&
              ctx.request?.headers.get('expo-origin') !== 'escholar://'
            )
              throw invalid();
            const account = await getSessionFromCtx(ctx);
            if (!account?.user.emailVerified)
              throw new APIError('UNAUTHORIZED', {
                message: 'Verify your email before linking Telegram.',
              });
            if (
              (
                await db.execute(
                  sql`SELECT 1 FROM app.user_controls WHERE user_id=${account.user.id} AND status<>'active'`,
                )
              ).rows.length
            )
              throw invalid();
            const ticket = makeToken();
            await db.execute(
              sql`INSERT INTO app.telegram_flows(token_hash,local_user_id,native_challenge,native_link,native_session_id,locale,expires_at) VALUES(${hash(ticket)},${account.user.id},${ctx.body.challenge},true,${account.session.id},${ctx.body.locale},now()+interval '2 minutes')`,
            );
            const url = new URL('/api/auth/telegram/start', origin);
            url.search = new URLSearchParams({
              handoff: ticket,
              locale: ctx.body.locale,
            }).toString();
            return ctx.json({ url: url.href });
          },
        ),
        telegramStart: createAuthEndpoint(
          '/telegram/start',
          {
            method: 'GET',
            query: z.object({
              locale: z.enum(['en', 'am']).default('en'),
              link: z.enum(['1']).optional(),
              native: z
                .string()
                .regex(/^[a-f0-9]{64}$/)
                .optional(),
              handoff: z.string().min(20).max(120).optional(),
            }),
          },
          async (ctx) => {
            if (ctx.query.link && ctx.query.native) throw invalid();
            const [handoff] = ctx.query.handoff
              ? (
                  await db.execute<Flow>(
                    sql`DELETE FROM app.telegram_flows f WHERE token_hash=${hash(ctx.query.handoff)} AND native_link AND verifier IS NULL AND expires_at>now() AND EXISTS(SELECT 1 FROM public.session s WHERE s.id=f.native_session_id AND s."userId"=f.local_user_id AND s."expiresAt">now()) RETURNING *`,
                  )
                ).rows
              : [];
            if (
              (ctx.query.handoff && (!handoff?.local_user_id || !handoff.native_challenge)) ||
              (handoff && (ctx.query.link || ctx.query.native))
            )
              throw invalid();
            const account = ctx.query.link ? await getSessionFromCtx(ctx) : null;
            if (ctx.query.link && !account?.user.emailVerified)
              throw new APIError('UNAUTHORIZED', {
                message: 'Sign in with a verified account before linking Telegram.',
              });
            const state = makeToken();
            const verifier = makeToken();
            await db.execute(sql`INSERT INTO app.telegram_flows (token_hash,verifier,locale,local_user_id,native_challenge,native_link,native_session_id,expires_at)
          VALUES (${hash(state)},${verifier},${handoff?.locale ?? ctx.query.locale},${handoff?.local_user_id ?? account?.user.id ?? null},${handoff?.native_challenge ?? ctx.query.native ?? null},${!!handoff},${handoff?.native_session_id ?? null},now()+interval '10 minutes')`);
            ctx.setCookie(cookie, state, cookieOptions);
            const url = new URL('/auth', issuer);
            url.search = new URLSearchParams({
              client_id: clientId!,
              redirect_uri: callback,
              response_type: 'code',
              scope: 'openid profile',
              state,
              code_challenge: createHash('sha256').update(verifier).digest('base64url'),
              code_challenge_method: 'S256',
            }).toString();
            throw ctx.redirect(url.href);
          },
        ),
        telegramCallback: createAuthEndpoint(
          '/telegram/callback',
          {
            method: 'GET',
            query: z.object({
              state: z.string().max(120),
              code: z.string().max(3000).optional(),
              error: z.string().optional(),
            }),
          },
          async (ctx) => {
            const sessionToken = ctx.getCookie(cookie);
            if (!sessionToken || sessionToken !== ctx.query.state || !ctx.query.code)
              throw invalid();
            const [expected] = (
              await db.execute<Flow>(sql`DELETE FROM app.telegram_flows WHERE token_hash=${hash(sessionToken)}
          AND verifier IS NOT NULL AND expires_at>now() RETURNING *`)
            ).rows;
            if (!expected?.verifier) throw invalid();
            const response = await fetch(`${issuer}/token`, {
              method: 'POST',
              redirect: 'error',
              signal: AbortSignal.timeout(9000),
              headers: {
                'content-type': 'application/x-www-form-urlencoded',
                Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`,
              },
              body: new URLSearchParams({
                grant_type: 'authorization_code',
                code: ctx.query.code,
                redirect_uri: callback,
                client_id: clientId!,
                code_verifier: expected.verifier,
              }),
            });
            if (!response.ok) throw invalid();
            const token = (await response.json()).id_token;
            const { payload } = await jwtVerify(String(token), jwks, {
              issuer,
              audience: clientId,
              algorithms: ['RS256', 'ES256'],
              maxTokenAge: '10 minutes',
            });
            const subject = audience.parse(payload.sub);
            const displayName =
              String(payload.name || 'Telegram student')
                .trim()
                .slice(0, 130) || 'Telegram student';
            let linked = (
              await db.execute<{
                id: string;
              }>(sql`SELECT "userId" AS id FROM public.account
          WHERE "providerId"='telegram' AND "accountId"=${subject}`)
            ).rows[0]?.id;
            if (expected.local_user_id) {
              const signedIn = expected.native_link ? null : await getSessionFromCtx(ctx);
              const nativeUser =
                expected.native_link && expected.native_challenge
                  ? (
                      await db.execute(
                        sql`SELECT id FROM public."user" u WHERE id=${expected.local_user_id} AND "emailVerified" AND EXISTS(SELECT 1 FROM public.session s WHERE s.id=${expected.native_session_id} AND s."userId"=u.id AND s."expiresAt">now()) AND NOT EXISTS(SELECT 1 FROM app.user_controls c WHERE c.user_id=u.id AND c.status<>'active')`,
                      )
                    ).rows[0]
                  : null;
              if (
                (expected.native_link
                  ? !nativeUser
                  : signedIn?.user.id !== expected.local_user_id) ||
                (linked && linked !== expected.local_user_id)
              )
                throw invalid();
              if (!linked) {
                const result =
                  await db.execute(sql`INSERT INTO public.account(id,"providerId","accountId","userId")
              VALUES (${randomUUID()},'telegram',${subject},${expected.local_user_id})
              ON CONFLICT("providerId","accountId") DO NOTHING RETURNING id`);
                if (!result.rows.length) throw invalid();
              }
              linked = expected.local_user_id;
            }
            if (linked) {
              if (expected.native_challenge) {
                ctx.setCookie(cookie, '', { ...cookieOptions, maxAge: 0 });
                throw ctx.redirect(
                  await nativeHandoff(
                    linked,
                    expected.native_challenge,
                    expected.locale,
                    expected.native_session_id,
                  ),
                );
              }
              const user = await ctx.context.internalAdapter.findUserById(linked);
              if (!user) throw invalid();
              const session = await ctx.context.internalAdapter.createSession(user.id);
              if (!session) throw invalid();
              await setSessionCookie(ctx, { user, session });
              ctx.setCookie(cookie, '', { ...cookieOptions, maxAge: 0 });
              throw ctx.redirect(new URL(`/${expected.locale}/auth/complete`, origin).href);
            }
            const pending = makeToken();
            await db.execute(sql`INSERT INTO app.telegram_flows (token_hash,subject,display_name,locale,native_challenge,expires_at)
          VALUES (${hash(pending)},${subject},${displayName},${expected.locale},${expected.native_challenge},now()+interval '10 minutes')`);
            ctx.setCookie(cookie, pending, cookieOptions);
            throw ctx.redirect(new URL(`/${expected.locale}/telegram`, origin).href);
          },
        ),
        telegramEmail: createAuthEndpoint(
          '/telegram/email',
          {
            method: 'POST',
            body: z.object({ email: z.email().max(254) }),
          },
          async (ctx) => {
            if (ctx.request?.headers.get('origin') !== origin.origin) throw invalid();
            if (!emailEnabled())
              throw new APIError('SERVICE_UNAVAILABLE', {
                message: 'Email verification is temporarily unavailable.',
              });
            const pending = ctx.getCookie(cookie);
            if (!pending || !(await flow(pending))?.subject) throw invalid();
            const email = ctx.body.email.toLowerCase();
            const exists = await db.execute(sql`SELECT id FROM public."user" WHERE email=${email}`);
            if (exists.rows.length)
              throw new APIError('CONFLICT', {
                message:
                  'Sign in to the existing account first, then link Telegram in your profile.',
              });
            const code = randomInt(100000, 1000000).toString();
            const result =
              await db.execute(sql`UPDATE app.telegram_flows SET email=${email},code_hash=${otpHash(pending, code).toString('hex')},
          last_sent_at=now() WHERE token_hash=${hash(pending)} AND expires_at>now() AND attempts<5
          AND (last_sent_at IS NULL OR last_sent_at<now()-interval '60 seconds') RETURNING token_hash`);
            if (!result.rows.length)
              throw new APIError('TOO_MANY_REQUESTS', {
                message: 'Wait a minute before requesting another code.',
              });
            await deliverEmail(
              email,
              'Schoaid sign-in code',
              `Your code is ${code}. It expires in 10 minutes.`,
              `telegram-${hash(pending)}-${Date.now()}`,
            );
            return ctx.json({ sent: true });
          },
        ),
        telegramVerify: createAuthEndpoint(
          '/telegram/verify',
          {
            method: 'POST',
            body: z.object({ code: z.string().regex(/^\d{6}$/) }),
          },
          async (ctx) => {
            if (ctx.request?.headers.get('origin') !== origin.origin) throw invalid();
            const pending = ctx.getCookie(cookie);
            if (!pending) throw invalid();
            const [expected] = (
              await db.execute<Flow>(sql`UPDATE app.telegram_flows SET attempts=attempts+1
          WHERE token_hash=${hash(pending)} AND subject IS NOT NULL AND expires_at>now() AND attempts<5 RETURNING *`)
            ).rows;
            if (
              !expected?.code_hash ||
              !timingSafeEqual(
                Buffer.from(expected.code_hash, 'hex'),
                otpHash(pending, ctx.body.code),
              )
            ) {
              throw new APIError('BAD_REQUEST', { message: 'The code is incorrect or expired.' });
            }
            const userId = await db.transaction(async (tx) => {
              const result = await tx.execute(
                sql`DELETE FROM app.telegram_flows WHERE token_hash=${hash(pending)} AND code_hash=${expected.code_hash} RETURNING token_hash`,
              );
              if (!result.rows.length) throw invalid();
              const id = randomUUID();
              const account =
                await tx.execute(sql`INSERT INTO public."user" (id,name,email,"emailVerified")
            VALUES (${id},${expected.display_name},${expected.email},true) ON CONFLICT(email) DO NOTHING RETURNING id`);
              if (!account.rows.length)
                throw new APIError('CONFLICT', {
                  message: 'Sign in to the existing account and link Telegram.',
                });
              const link =
                await tx.execute(sql`INSERT INTO public.account(id,"providerId","accountId","userId")
            VALUES (${randomUUID()},'telegram',${expected.subject},${id}) ON CONFLICT("providerId","accountId") DO NOTHING RETURNING id`);
              if (!link.rows.length) throw invalid();
              return id;
            });
            if (expected.native_challenge) {
              ctx.setCookie(cookie, '', { ...cookieOptions, maxAge: 0 });
              return ctx.json({
                destination: await nativeHandoff(
                  userId,
                  expected.native_challenge,
                  expected.locale,
                ),
              });
            }
            const user = await ctx.context.internalAdapter.findUserById(userId);
            if (!user) throw invalid();
            const session = await ctx.context.internalAdapter.createSession(user.id);
            if (!session) throw invalid();
            await setSessionCookie(ctx, { user, session });
            ctx.setCookie(cookie, '', { ...cookieOptions, maxAge: 0 });
            return ctx.json({ destination: `/${expected.locale}/auth/complete` });
          },
        ),
        telegramExchange: createAuthEndpoint(
          '/telegram/exchange',
          {
            method: 'POST',
            body: z.object({
              code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
              verifier: z.string().regex(/^[A-Za-z0-9_-]{22,120}$/),
            }),
          },
          async (ctx) => {
            if (
              ctx.request?.headers.get('origin') !== 'escholar://' &&
              ctx.request?.headers.get('expo-origin') !== 'escholar://'
            )
              throw invalid();
            const [grant] = (
              await db.execute<Flow>(sql`DELETE FROM app.telegram_flows f WHERE token_hash=${hash(ctx.body.code)}
          AND NOT native_link AND native_challenge=${hash(ctx.body.verifier)} AND local_user_id IS NOT NULL AND verifier IS NULL AND subject IS NULL
          AND expires_at>now() AND (native_session_id IS NULL OR EXISTS(SELECT 1 FROM public.session s WHERE s.id=f.native_session_id AND s."userId"=f.local_user_id AND s."expiresAt">now())) RETURNING *`)
            ).rows;
            if (!grant?.local_user_id) throw invalid();
            const user = await ctx.context.internalAdapter.findUserById(grant.local_user_id);
            if (!user) throw invalid();
            const session = await ctx.context.internalAdapter.createSession(user.id);
            if (!session) throw invalid();
            await setSessionCookie(ctx, { user, session });
            return ctx.json({ signedIn: true });
          },
        ),
      },
    },
  ];
}
