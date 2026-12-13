import { Hono } from 'hono';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import { requireUser } from '../../middleware/session.ts';
import { body, valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { appleNotification, appleNotificationTransaction } from '../../integrations/apple-store.ts';
import {
  verifyGoogleNotification,
  acknowledgeGooglePurchase,
} from '../../integrations/google-play.ts';
import {
  confirmStorePurchase,
  mobileBilling,
  observeStorePurchase,
  saveVerifiedSubscription,
} from './service.ts';
import { storePurchase } from './schemas.ts';
export const storeBillingRoutes = new Hono();
const route = registerRoute(storeBillingRoutes);
route(
  {
    method: 'get',
    path: '/mobile/billing',
    summary: 'Read your store purchase options, binding and subscription status',
    authenticated: true,
  },
  async (c) => {
    const user = await requireUser(c, 'billing.manage_own');
    return c.json(await mobileBilling(user.id));
  },
);
route(
  {
    method: 'post',
    path: '/mobile/billing/verify',
    summary: 'Verify a store subscription and grant access to its original account',
    authenticated: true,
    input: storePurchase,
  },
  async (c) => {
    const user = await requireUser(c, 'billing.manage_own');
    return c.json(await confirmStorePurchase(user.id, await body(c, storePurchase)));
  },
);
route(
  {
    method: 'post',
    path: '/webhooks/apple-store',
    summary: 'Receive verified App Store Server Notifications V2',
    input: z.object({ signedPayload: z.string().min(30).max(100000) }),
  },
  async (c) => {
    const input = await body(c, z.object({ signedPayload: z.string().min(30).max(100000) })),
      event = await appleNotification(input.signedPayload);
    if (event.data?.signedTransactionInfo) {
      const transaction = await appleNotificationTransaction(event.data.signedTransactionInfo);
      if (transaction.originalTransactionId)
        await saveVerifiedSubscription(
          await observeStorePurchase({
            provider: 'apple',
            transactionId: transaction.originalTransactionId,
          }),
        );
    }
    return c.json({ received: true });
  },
);
route(
  {
    method: 'post',
    path: '/webhooks/google-play',
    summary: 'Receive authenticated Google Play Pub/Sub notifications',
  },
  async (c) => {
    await verifyGoogleNotification(c.req.header('authorization'));
    const envelope = await body(
      c,
      z.object({ message: z.object({ data: z.string().max(100000) }) }),
    );
    let decoded: unknown;
    try {
      decoded = JSON.parse(Buffer.from(envelope.message.data, 'base64').toString('utf8'));
    } catch {
      throw new HTTPException(400, { message: 'Invalid notification.' });
    }
    const event = valid(
      z.object({
        packageName: z.string(),
        subscriptionNotification: z
          .object({ purchaseToken: z.string().min(10).max(6000) })
          .optional(),
        testNotification: z.object({}).optional(),
      }),
      decoded,
    );
    if (event.packageName !== process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim())
      throw new HTTPException(400, { message: 'Invalid notification package.' });
    if (event.subscriptionNotification) {
      const token = event.subscriptionNotification.purchaseToken,
        verified = await observeStorePurchase({ provider: 'google', purchaseToken: token });
      const owned = await saveVerifiedSubscription(verified);
      if (owned && verified.active) await acknowledgeGooglePurchase(token, verified.productId);
    }
    return c.json({ received: true });
  },
);
