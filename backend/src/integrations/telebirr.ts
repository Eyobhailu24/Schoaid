import { createPrivateKey, createPublicKey, randomBytes, sign, verify, constants } from 'node:crypto';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

function config() {
  const keys = ['TELEBIRR_API_URL','TELEBIRR_CHECKOUT_URL','TELEBIRR_FABRIC_APP_ID','TELEBIRR_APP_SECRET',
    'TELEBIRR_MERCHANT_APP_ID','TELEBIRR_MERCHANT_CODE','TELEBIRR_PRIVATE_KEY','TELEBIRR_PUBLIC_KEY'] as const;
  const values = Object.fromEntries(keys.map((key) => [key, process.env[key]?.trim()])) as Record<typeof keys[number], string | undefined>;
  if (keys.some((key) => !values[key])) return null;
  return values as Record<typeof keys[number], string>;
}

export const telebirrDirectEnabled = () => Boolean(config());
const timestamp = () => Math.floor(Date.now() / 1000).toString();
const nonce = () => randomBytes(16).toString('hex');
const sigType = 'SHA256WithRSA';
const providerResponse = z.object({
  result: z.string().optional(), code: z.union([z.string(), z.number()]).optional(), sign: z.string().optional(),
  sign_type: z.string().optional(), biz_content: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

function canonical(top: Record<string, unknown>) {
  const { biz_content, ...outer } = top;
  const combined = { ...outer, ...(biz_content && typeof biz_content === 'object' ? biz_content : {}) };
  return Object.entries(combined).filter(([key, value]) =>
    !['sign', 'sign_type'].includes(key) && value !== null && value !== undefined
  ).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${key}=${typeof value === 'object' ? JSON.stringify(value) : String(value)}`).join('&');
}

function keyText(value: string, type: 'PRIVATE KEY' | 'PUBLIC KEY') {
  return value.includes('BEGIN ') ? value.replace(/\\n/g, '\n') : `-----BEGIN ${type}-----\n${value}\n-----END ${type}-----`;
}

function signed(fields: Record<string, unknown>, privateKey: string) {
  return sign('sha256', Buffer.from(canonical(fields)), {
    key: createPrivateKey(keyText(privateKey, 'PRIVATE KEY')), padding: constants.RSA_PKCS1_PSS_PADDING, saltLength:32,
  }).toString('base64');
}

function verifyTelebirr(fields: Record<string, unknown>, publicKey: string) {
  if (typeof fields.sign !== 'string' || fields.sign_type !== sigType) return false;
  return verify('sha256', Buffer.from(canonical(fields)), {
    key: createPublicKey(keyText(publicKey, 'PUBLIC KEY')), padding: constants.RSA_PKCS1_PSS_PADDING, saltLength:32,
  }, Buffer.from(fields.sign, 'base64'));
}

async function request(url: URL, data: Record<string, unknown>, headers: Record<string, string>) {
  if (url.protocol !== 'https:') throw new Error('Telebirr endpoints must use HTTPS.');
  const response = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, redirect: 'error',
    body: JSON.stringify(data), signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new HTTPException(502, { message: 'Telebirr is temporarily unavailable.' });
  return response.json();
}

let tokenCache: { key: string; token: string; expires: number } | undefined;
async function merchantRequest(method: 'preOrder' | 'queryOrder', content: Record<string, unknown>) {
  const settings = config();
  if (!settings) throw new HTTPException(503, { message: 'Direct Telebirr checkout is unavailable.' });
  const base = settings.TELEBIRR_API_URL.replace(/\/$/, '');
  const appKey = settings.TELEBIRR_FABRIC_APP_ID;
  if (!tokenCache || tokenCache.key !== appKey || tokenCache.expires <= Date.now()) {
    const { token } = z.object({ token: z.string().min(1) }).parse(await request(
      new URL(process.env.TELEBIRR_TOKEN_URL?.trim() || `${base}/payment/v1/token`),
      { appSecret: settings.TELEBIRR_APP_SECRET }, { 'X-APP-Key': appKey },
    ));
    tokenCache = { key: appKey, token: /^Bearer\s/i.test(token) ? token : `Bearer ${token}`, expires: Date.now() + 240_000 };
  }
  const payload = {
    method: method === 'preOrder' ? 'payment.preorder' : 'payment.queryorder', nonce_str: nonce(), timestamp: timestamp(), version: '1.0',
    biz_content: { appid: settings.TELEBIRR_MERCHANT_APP_ID, merch_code: settings.TELEBIRR_MERCHANT_CODE, ...content },
  };
  const result = providerResponse.parse(await request(new URL(`${base}/payment/v1/merchant/${method}`),
    { ...payload, sign: signed(payload, settings.TELEBIRR_PRIVATE_KEY), sign_type: sigType },
    { 'X-APP-Key': appKey, Authorization: tokenCache.token },
  ));
  const success = result.result === 'SUCCESS' || ['0','00000'].includes(String(result.code));
  if (!success || !result.biz_content) throw new HTTPException(502, { message: 'Telebirr could not confirm this order yet.' });
  if (method === 'queryOrder' && result.sign && !verifyTelebirr(result, settings.TELEBIRR_PUBLIC_KEY)) {
    throw new HTTPException(502, { message: 'The Telebirr order response could not be verified.' });
  }
  return { settings, content: result.biz_content };
}

export async function telebirrCheckout(ref: string, minor: number, locale: 'en' | 'am') {
  const origin = new URL(process.env.BETTER_AUTH_URL || 'http://localhost:3000').origin;
  const { settings, content } = await merchantRequest('preOrder', {
    merch_order_id: ref, trade_type: 'Checkout', title: 'Schoaid Premium', total_amount: (minor / 100).toFixed(2),
    trans_currency: 'ETB', timeout_express: '30m', business_type: 'BuyGoods',
    notify_url: process.env.TELEBIRR_NOTIFY_URL?.trim() || `${origin}/api/v1/webhooks/telebirr`,
    redirect_url: `${origin}/${locale}/billing?payment=${encodeURIComponent(ref)}`,
  });
  if (typeof content.prepay_id !== 'string' || !content.prepay_id) throw new Error('Telebirr returned no prepay ID.');
  const fields = { appid: settings.TELEBIRR_MERCHANT_APP_ID, merch_code: settings.TELEBIRR_MERCHANT_CODE,
    nonce_str: nonce(), prepay_id: content.prepay_id, timestamp: timestamp() };
  const url = new URL(settings.TELEBIRR_CHECKOUT_URL);
  if (url.protocol !== 'https:') throw new Error('Telebirr checkout must use HTTPS.');
  for (const [key, value] of Object.entries({ ...fields, sign: signed(fields, settings.TELEBIRR_PRIVATE_KEY),
    sign_type: sigType, version: '1.0', trade_type: 'Checkout', language: locale })) url.searchParams.set(key, value);
  return url.href;
}

function minorUnits(value: unknown) {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(value));
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2,'0')) : null;
}

export async function telebirrStatus(ref: string) {
  const { settings, content } = await merchantRequest('queryOrder', { merch_order_id: ref });
  const status = String(content.trade_status ?? content.order_status);
  if (!['PAY_SUCCESS','Completed'].includes(status)) return null;
  const verifiedRef = String(content.payment_order_id ?? content.trans_order_id ?? content.order_id ?? '');
  const amount = minorUnits(content.total_amount);
  const paid = content.trans_end_time ?? content.pay_time;
  const numericTime = typeof paid==='number' || (typeof paid==='string' && /^\d{10,13}$/.test(paid)) ? Number(paid) : NaN;
  const time = Number.isFinite(numericTime) ? (numericTime < 10_000_000_000 ? numericTime * 1000 : numericTime)
    : typeof paid==='string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(paid) ? Date.parse(paid) : NaN;
  if (content.merch_order_id !== ref || (content.merch_code && content.merch_code !== settings.TELEBIRR_MERCHANT_CODE)
    || content.trans_currency !== 'ETB' || !verifiedRef || amount === null || !Number.isFinite(time) || time <= 0) return null;
  return { reference: verifiedRef, amount, paidAt: new Date(time).toISOString() };
}

export function telebirrNotification(fields: unknown) {
  const settings = config();
  const result = z.object({ merch_order_id: z.string().regex(/^[a-zA-Z0-9]{6,64}$/),
    merch_code: z.string().optional(), appid: z.string().optional() }).passthrough().safeParse(fields);
  if (!settings || !result.success || !verifyTelebirr(result.data, settings.TELEBIRR_PUBLIC_KEY)) {
    throw new HTTPException(400, { message: 'Invalid Telebirr notification.' });
  }
  if ((result.data.merch_code && result.data.merch_code !== settings.TELEBIRR_MERCHANT_CODE)
    || (result.data.appid && result.data.appid !== settings.TELEBIRR_MERCHANT_APP_ID)) {
    throw new HTTPException(400, { message: 'Invalid Telebirr merchant.' });
  }
  return result.data.merch_order_id;
}
