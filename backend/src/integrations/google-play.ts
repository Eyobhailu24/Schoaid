import { JWT, OAuth2Client } from 'google-auth-library';
import { HTTPException } from 'hono/http-exception';
import {
  allowedStoreEnvironments,
  storeProducts,
  storeReady,
} from '../modules/store-billing/config.ts';
import type { VerifiedSubscription } from '../modules/store-billing/schemas.ts';
import { z } from 'zod';
type Subscription = {
  linkedPurchaseToken?: string;
  startTime?: string;
  subscriptionState?: string;
  testPurchase?: object;
  acknowledgementState?: string;
  externalAccountIdentifiers?: {
    obfuscatedExternalAccountId?: string;
  };
  lineItems?: {
    productId: string;
    expiryTime?: string;
    autoRenewingPlan?: {
      autoRenewEnabled?: boolean;
    };
  }[];
};
let auth: JWT | undefined;
async function playClient() {
  if (!storeReady('google'))
    throw new HTTPException(503, { message: 'Google Play purchases are not configured.' });
  if (!auth) {
    const credentials = z
      .object({
        type: z.literal('service_account'),
        client_email: z.email(),
        private_key: z.string().min(30),
      })
      .parse(JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON!));
    auth = new JWT({
      email: credentials.client_email,
      key: credentials.private_key,
      scopes: ['https://www.googleapis.com/auth/androidpublisher'],
    });
  }
  return auth;
}
const base = () =>
  'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
  encodeURIComponent(process.env.GOOGLE_PLAY_PACKAGE_NAME!.trim());
export async function verifyGooglePurchase(token: string): Promise<VerifiedSubscription> {
  const verifiedAt = new Date();
  const client = await playClient();
  const { data } = await client.request<Subscription>({
    url: base() + '/purchases/subscriptionsv2/tokens/' + encodeURIComponent(token),
    timeout: 10000,
  });
  const environment = data.testPurchase ? 'sandbox' : 'production';
  if (!allowedStoreEnvironments().includes(environment))
    throw new HTTPException(400, {
      message: 'This purchase belongs to a different store environment.',
    });
  const products = storeProducts('google'),
    item = data.lineItems
      ?.filter((x) => products[x.productId])
      .sort((a, b) => Date.parse(b.expiryTime ?? '') - Date.parse(a.expiryTime ?? ''))[0];
  if (
    !item?.expiryTime ||
    !data.startTime ||
    !data.externalAccountIdentifiers?.obfuscatedExternalAccountId
  )
    throw new HTTPException(400, { message: 'This subscription is not supported.' });
  const endsAt = new Date(item.expiryTime),
    startsAt = new Date(data.startTime);
  if (
    !Number.isFinite(endsAt.getTime()) ||
    !Number.isFinite(startsAt.getTime()) ||
    endsAt <= startsAt
  )
    throw new Error('Invalid store period.');
  return {
    verifiedAt,
    replacedReference: data.linkedPurchaseToken,
    provider: 'google',
    environment,
    reference: token,
    accountToken: data.externalAccountIdentifiers.obfuscatedExternalAccountId,
    productId: item.productId,
    planCode: products[item.productId],
    startsAt,
    endsAt,
    active:
      [
        'SUBSCRIPTION_STATE_ACTIVE',
        'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
        'SUBSCRIPTION_STATE_CANCELED',
      ].includes(data.subscriptionState ?? '') && endsAt.getTime() > Date.now(),
    autoRenew: item.autoRenewingPlan?.autoRenewEnabled ?? false,
  };
}
export async function acknowledgeGooglePurchase(token: string, productId: string) {
  const client = await playClient();
  const { data } = await client.request<Subscription>({
    url: base() + '/purchases/subscriptionsv2/tokens/' + encodeURIComponent(token),
    timeout: 10000,
  });
  if (data.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED') return;
  await client.request({
    method: 'POST',
    url:
      base() +
      '/purchases/subscriptions/' +
      encodeURIComponent(productId) +
      '/tokens/' +
      encodeURIComponent(token) +
      ':acknowledge',
    data: {},
    timeout: 10000,
  });
}
const oidc = new OAuth2Client();
export async function verifyGoogleNotification(authorization: string | undefined) {
  const audience = process.env.GOOGLE_PLAY_NOTIFICATION_AUDIENCE?.trim(),
    email = process.env.GOOGLE_PLAY_NOTIFICATION_EMAIL?.trim();
  if (!audience || !email)
    throw new HTTPException(503, { message: 'Google Play notifications are not configured.' });
  if (!authorization?.startsWith('Bearer '))
    throw new HTTPException(401, { message: 'Notification authentication required.' });
  const ticket = await oidc
    .verifyIdToken({ idToken: authorization.slice(7), audience })
    .catch(() => {
      throw new HTTPException(401, { message: 'Invalid notification identity.' });
    });
  const payload = ticket.getPayload();
  if (
    !payload?.email_verified ||
    payload.email !== email ||
    !['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)
  )
    throw new HTTPException(401, { message: 'Invalid notification identity.' });
}
