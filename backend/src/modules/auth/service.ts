import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { APIError,createAuthMiddleware } from 'better-auth/api';
import { emailOTP } from 'better-auth/plugins';
import { sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { emailPasswordEnabled,serverEnv } from '../../config/env.ts';
import { db } from '../../db/client.ts';
import * as schema from '../../db/schema/auth.ts';
import { deliverEmail,emailEnabled } from '../../integrations/email.ts';
import { stripePlugins } from '../../integrations/stripe.ts';
import { telegramPlugins } from './telegram.ts';
import { trustedWebOrigins } from './origins.ts';
const env = serverEnv();
export const auth = betterAuth({
    appName: 'Schoaid',
    hooks:{before:createAuthMiddleware(async ctx=>{
        if(ctx.path==='/update-user'&&ctx.body&&Object.hasOwn(ctx.body,'name')){
            const name=typeof ctx.body.name==='string'?ctx.body.name.trim():'';
            if(name.length<2||name.length>100)throw new APIError('BAD_REQUEST',{message:'Use a name between 2 and 100 characters.'});
            ctx.body.name=name;
        }
        if(ctx.path==='/change-email'){
            const session=await auth.api.getSession({headers:ctx.headers??new Headers()});
            if(session&&!session.user.emailVerified)throw new APIError('FORBIDDEN',{message:'Verify your current email before changing it.'});
        }
    })},
    databaseHooks: { session: { create: { before: async (session) => {
                    const blocked = await db.execute(sql `SELECT 1 FROM app.user_controls WHERE user_id=${session.userId} AND status<>'active'`);
                    if (blocked.rows.length)
                        throw new APIError('FORBIDDEN', { message: 'This account is suspended or closed.' });
                } } } },
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [...trustedWebOrigins(), 'escholar://',...(process.env.APPLE_SIGN_IN_CLIENT_ID?.trim()?['https://appleid.apple.com']:[])],
    user: {changeEmail:{
        enabled:emailEnabled(),updateEmailWithoutVerification:false,
        sendChangeEmailConfirmation:async({user,newEmail,url})=>deliverEmail(user.email,'Confirm your Schoaid email change',`You requested to change your email to ${newEmail}. Confirm this request: ${url}`,randomUUID()),
    }},
    database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
    emailAndPassword: {
        enabled: emailPasswordEnabled, minPasswordLength: 10, requireEmailVerification: process.env.NODE_ENV === 'production',
        resetPasswordTokenExpiresIn: 1800, revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({ user, url }) => deliverEmail(user.email, 'Reset your Schoaid password', url, randomUUID()),
    },
    emailVerification: {
        sendOnSignUp: emailEnabled(), autoSignInAfterVerification: true,
        sendVerificationEmail: async ({ user, url }) => deliverEmail(user.email, 'Verify your Schoaid email', url, randomUUID()),
    },
    onAPIError: { errorURL: new URL('/en/verify-email', env.BETTER_AUTH_URL).href },
    account: { accountLinking: { enabled: false } },
    plugins: [expo(), emailOTP({
            otpLength: 6, expiresIn: 600, allowedAttempts: 5, storeOTP: 'hashed',
            async sendVerificationOTP({ email, otp }) { await deliverEmail(email, 'Your Schoaid code', `Your code is ${otp}. It expires in 10 minutes.`, randomUUID()); },
        }), ...stripePlugins(), ...telegramPlugins()],
    socialProviders: {
        ...(process.env.APPLE_SIGN_IN_CLIENT_ID?.trim()&&process.env.APPLE_SIGN_IN_CLIENT_SECRET?.trim()?{apple:{clientId:process.env.APPLE_SIGN_IN_CLIENT_ID.trim(),clientSecret:process.env.APPLE_SIGN_IN_CLIENT_SECRET.trim()}}:{}),
        ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
            ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
            : {}),
        ...(process.env.FACEBOOK_CLIENT_ID?.trim() && process.env.FACEBOOK_CLIENT_SECRET?.trim()
            ? { facebook: { clientId: process.env.FACEBOOK_CLIENT_ID.trim(), clientSecret: process.env.FACEBOOK_CLIENT_SECRET.trim() } } : {}),
    },
    rateLimit: { enabled: true, customRules: {
            '/request-password-reset': { window: 60, max: 3 },
            '/reset-password': { window: 60, max: 10 },
            '/change-email': {window:60,max:3},
            '/change-password': {window:60,max:5},
        } },
});
