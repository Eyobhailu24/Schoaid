import { emailOTP } from 'better-auth/plugins';
import { deliverEmail,emailEnabled } from '../../integrations/email.ts';
import { randomUUID } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { expo } from '@better-auth/expo';
import { emailPasswordEnabled, serverEnv } from '../../config/env.ts';
import { db } from '../../db/client.ts';
import * as schema from '../../db/schema/auth.ts';
import { stripePlugins } from '../../integrations/stripe.ts';
import { telegramPlugins } from './telegram.ts';

const env = serverEnv();

export const auth = betterAuth({
  appName: 'Schoaid',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: ['escholar://'],
  database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
  emailAndPassword: { enabled: emailPasswordEnabled, minPasswordLength: 10, requireEmailVerification:process.env.NODE_ENV==='production',
    resetPasswordTokenExpiresIn: 1800, revokeSessionsOnPasswordReset: true,
    sendResetPassword:async({user,url})=>deliverEmail(user.email,'Reset your Schoaid password',url,randomUUID()),
  },
  emailVerification:{
    sendOnSignUp:emailEnabled(),autoSignInAfterVerification:true,
    sendVerificationEmail:async({user,url})=>deliverEmail(user.email,'Verify your Schoaid email',url,randomUUID()),
  },
  onAPIError:{errorURL:new URL('/en/verify-email',env.BETTER_AUTH_URL).href},
  account: { accountLinking: { enabled: false } },
  plugins: [expo(),emailOTP({
    otpLength:6,expiresIn:600,allowedAttempts:5,storeOTP:'hashed',
    async sendVerificationOTP({email,otp}){await deliverEmail(email,'Your Schoaid code',`Your code is ${otp}. It expires in 10 minutes.`,randomUUID());},
  }), ...stripePlugins(), ...telegramPlugins()],
  socialProviders: {
    ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {}),
    ...(process.env.FACEBOOK_CLIENT_ID?.trim() && process.env.FACEBOOK_CLIENT_SECRET?.trim()
      ? { facebook: { clientId: process.env.FACEBOOK_CLIENT_ID.trim(), clientSecret: process.env.FACEBOOK_CLIENT_SECRET.trim() } } : {}),
  },
  rateLimit: { enabled: true, customRules: {
    '/request-password-reset': { window: 60, max: 3 },
    '/reset-password': { window: 60, max: 10 },
  } },
});
