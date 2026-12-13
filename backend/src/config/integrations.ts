import { createPrivateKey, createPublicKey } from 'node:crypto';

export type IntegrationReadiness = { id: string; status: 'configured' | 'missing' | 'invalid'; missing: string[]; issues: string[] };

export function integrationReadiness(): IntegrationReadiness[] {
  const env = process.env;
  const definitions: Record<string, string[]> = {
    database: ['DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL'],
    google: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
    appleSignIn:['APPLE_SIGN_IN_CLIENT_ID','APPLE_SIGN_IN_CLIENT_SECRET'],
    appleStore:['STORE_BILLING_ENVIRONMENT','STORE_BILLING_ENCRYPTION_KEY','APPLE_STORE_ISSUER_ID','APPLE_STORE_KEY_ID','APPLE_STORE_PRIVATE_KEY','APPLE_STORE_BUNDLE_ID','APPLE_STORE_PRODUCTS',...(env.STORE_BILLING_ENVIRONMENT==='production'?['APPLE_STORE_APP_ID']:[])],
    googlePlay:['STORE_BILLING_ENVIRONMENT','STORE_BILLING_ENCRYPTION_KEY','GOOGLE_PLAY_SERVICE_ACCOUNT_JSON','GOOGLE_PLAY_PACKAGE_NAME','GOOGLE_PLAY_PRODUCTS','GOOGLE_PLAY_NOTIFICATION_AUDIENCE','GOOGLE_PLAY_NOTIFICATION_EMAIL'],
    facebook: ['FACEBOOK_CLIENT_ID', 'FACEBOOK_CLIENT_SECRET'],
    telegram: ['TELEGRAM_CLIENT_ID', 'TELEGRAM_CLIENT_SECRET', 'RESEND_API_KEY', 'MAIL_FROM'],
    email: ['RESEND_API_KEY', 'MAIL_FROM'],
    stripe: ['STRIPE_SECRET_KEY', 'STRIPE_PRICE_ID', 'STRIPE_WEBHOOK_SECRET'],
    telebirr: ['TELEBIRR_API_URL', 'TELEBIRR_CHECKOUT_URL', 'TELEBIRR_FABRIC_APP_ID', 'TELEBIRR_APP_SECRET', 'TELEBIRR_MERCHANT_APP_ID', 'TELEBIRR_MERCHANT_CODE', 'TELEBIRR_PRIVATE_KEY', 'TELEBIRR_PUBLIC_KEY'],
    manualPayment: ['TELEBIRR_MANUAL_RECIPIENT', 'TELEBIRR_PRICE_MINOR', 'TELEBIRR_ACCESS_MONTHS'],
    storage: env.AWS_MODE === 'true' ? ['AWS_REGION', 'AWS_S3_PRIVATE_BUCKET'] : ['R2_ACCOUNT_ID', 'R2_PRIVATE_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'],
    scanning: ['FILE_SCAN_URL', 'FILE_SCAN_TOKEN'],
    ocr: ['GOOGLE_VISION_API_KEY'],
    help: ['XKIRO_API_KEY'],
    discovery: [],
  };
  return Object.entries(definitions).map(([id, keys]) => {
    const missing = keys.filter(key => !env[key]?.trim()); const issues: string[] = [];
    for (const key of keys.filter(key => /_URL$/.test(key) && env[key]?.trim())) {
      try {
        const url = new URL(env[key]!);
        if (id === 'database' && key === 'DATABASE_URL') {
          if (!['postgres:', 'postgresql:'].includes(url.protocol)) issues.push('DATABASE_URL must be a PostgreSQL URL.');
        } else if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) issues.push(`${key} must be an HTTP(S) URL without credentials.`);
        else if (env.NODE_ENV === 'production' && url.protocol !== 'https:' && !(id === 'scanning' && url.hostname === env.FILE_SCAN_INTERNAL_HOST)) issues.push(`${key} must use HTTPS in production.`);
      } catch { issues.push(`${key} is not a valid URL.`); }
    }
    if (id === 'database' && env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length < 32) issues.push('BETTER_AUTH_SECRET needs at least 32 characters.');
    if(['appleStore','googlePlay'].includes(id)){
      if(env.STORE_BILLING_ENVIRONMENT&&!['sandbox','production'].includes(env.STORE_BILLING_ENVIRONMENT))issues.push('STORE_BILLING_ENVIRONMENT must be sandbox or production.');
      if(env.STORE_BILLING_ENCRYPTION_KEY&&!/^[a-f0-9]{64}$/i.test(env.STORE_BILLING_ENCRYPTION_KEY))issues.push('STORE_BILLING_ENCRYPTION_KEY must contain 32 random bytes encoded as 64 hexadecimal characters.');
      if(env.STORE_BILLING_ALLOW_SANDBOX&&!['true','false'].includes(env.STORE_BILLING_ALLOW_SANDBOX))issues.push('STORE_BILLING_ALLOW_SANDBOX must be true or false.');
      const name=id==='appleStore'?'APPLE_STORE_PRODUCTS':'GOOGLE_PLAY_PRODUCTS';
      if(env[name])try{const parsed=JSON.parse(env[name]!);if(!parsed||Array.isArray(parsed)||typeof parsed!=='object'||!Object.keys(parsed).length||Object.values(parsed).some(value=>typeof value!=='string'||!/^[a-z][a-z0-9_-]{1,39}$/.test(value)))throw new Error();}catch{issues.push(name+' must map store product identifiers to existing plan codes.');}
      if(id==='appleStore'&&env.APPLE_STORE_APP_ID&&!/^\d+$/.test(env.APPLE_STORE_APP_ID))issues.push('APPLE_STORE_APP_ID must be the numeric App Store app identifier.');
      if(id==='googlePlay'&&env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON)try{const credentials=JSON.parse(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);if(credentials.type!=='service_account'||typeof credentials.client_email!=='string'||typeof credentials.private_key!=='string')throw new Error();}catch{issues.push('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON must contain service account credentials.');}
    }
    if (id === 'storage' && env.AWS_MODE && !['true', 'false'].includes(env.AWS_MODE)) issues.push('AWS_MODE must be true or false.');
    if (id === 'email' && env.MAIL_FROM && !/[^\s<>]+@[^\s<>]+\.[^\s<>]+/.test(env.MAIL_FROM)) issues.push('MAIL_FROM must contain a sender email address.');
    if (id === 'stripe' && env.STRIPE_PRICE_ID && !env.STRIPE_PRICE_ID.startsWith('price_')) issues.push('STRIPE_PRICE_ID must refer to a recurring Stripe price.');
    if (id === 'manualPayment') for (const key of ['TELEBIRR_PRICE_MINOR', 'TELEBIRR_ACCESS_MONTHS']) {
      if (env[key] && (!Number.isSafeInteger(Number(env[key])) || Number(env[key]) < 1)) issues.push(`${key} must be a positive integer.`);
    }
    if (id === 'telebirr') for (const key of ['TELEBIRR_PRIVATE_KEY', 'TELEBIRR_PUBLIC_KEY']) {
      const value = env[key]?.trim(); if (!value) continue;
      const kind = key.endsWith('PRIVATE_KEY') ? 'PRIVATE KEY' : 'PUBLIC KEY';
      try {
        const pem = value.includes('BEGIN ') ? value.replace(/\\n/g, '\n') : `-----BEGIN ${kind}-----\n${value}\n-----END ${kind}-----`;
        const parsed = kind === 'PRIVATE KEY' ? createPrivateKey(pem) : createPublicKey(pem);
        if (parsed.asymmetricKeyType !== 'rsa') issues.push(`${key} must be an RSA key.`);
      } catch { issues.push(`${key} could not be parsed.`); }
    }
    if (id === 'discovery' && env.DISCOVERY_INTERVAL_DAYS && !['7', '14'].includes(env.DISCOVERY_INTERVAL_DAYS)) issues.push('DISCOVERY_INTERVAL_DAYS must be 7 or 14.');
    if (id === 'help' && env.XKIRO_BASE_URL) {
      try { if (new URL(env.XKIRO_BASE_URL).protocol !== 'https:') issues.push('XKIRO_BASE_URL must use HTTPS.'); } catch { issues.push('XKIRO_BASE_URL is invalid.'); }
    }
    return { id, status: issues.length ? 'invalid' : missing.length ? 'missing' : 'configured', missing, issues };
  });
}

export function providerCallbacks() {
  const value = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
  const origin = new URL(value).origin;
  return {
    google: `${origin}/api/auth/callback/google`,apple:`${origin}/api/auth/callback/apple`, facebook: `${origin}/api/auth/callback/facebook`,
    telegram: `${origin}/api/auth/telegram/callback`, stripe: `${origin}/api/auth/stripe/webhook`,
    telebirr: `${origin}/api/v1/webhooks/telebirr`,
    appleStore:`${origin}/api/v1/webhooks/apple-store`,googlePlay:`${origin}/api/v1/webhooks/google-play`,
  };
}
