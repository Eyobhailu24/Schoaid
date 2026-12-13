import { readFile } from 'node:fs/promises';
import {
  APIException,
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
} from '@apple/app-store-server-library';
import { HTTPException } from 'hono/http-exception';
import {
  allowedStoreEnvironments,
  storeProducts,
  storeReady,
} from '../modules/store-billing/config.ts';
import type { VerifiedSubscription } from '../modules/store-billing/schemas.ts';
type Clients = { client: AppStoreServerAPIClient; verifier: SignedDataVerifier };
const clients = new Map<string, Promise<Clients>>();
async function appleClient(kind: 'sandbox' | 'production') {
  if (!storeReady('apple'))
    throw new HTTPException(503, { message: 'App Store purchases are not configured.' });
  if (!clients.has(kind))
    clients.set(
      kind,
      Promise.all(
        ['AppleRootCA-G3.cer', 'AppleRootCA-G2.cer'].map((name) =>
          readFile(new URL('./apple-certificates/' + name, import.meta.url)),
        ),
      ).then((roots) => {
        const environment = kind === 'sandbox' ? Environment.SANDBOX : Environment.PRODUCTION,
          bundle = process.env.APPLE_STORE_BUNDLE_ID!.trim();
        return {
          client: new AppStoreServerAPIClient(
            process.env.APPLE_STORE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
            process.env.APPLE_STORE_KEY_ID!.trim(),
            process.env.APPLE_STORE_ISSUER_ID!.trim(),
            bundle,
            environment,
          ),
          verifier: new SignedDataVerifier(
            roots,
            true,
            environment,
            bundle,
            kind === 'production' ? Number(process.env.APPLE_STORE_APP_ID) : undefined,
          ),
        };
      }),
    );
  return clients.get(kind)!;
}
export async function verifyApplePurchase(transactionId: string): Promise<VerifiedSubscription> {
  const verifiedAt = new Date(),
    environments = allowedStoreEnvironments();
  for (const [index, environment] of environments.entries()) {
    const { client, verifier } = await appleClient(environment);
    let original;
    try {
      original = await client.getTransactionInfo(transactionId);
    } catch (error) {
      if (
        error instanceof APIException &&
        error.httpStatusCode === 404 &&
        index + 1 < environments.length
      )
        continue;
      throw error;
    }
    if (!original.signedTransactionInfo) throw new Error('Store transaction is missing.');
    const requested = await verifier.verifyAndDecodeTransaction(original.signedTransactionInfo),
      result = await client.getAllSubscriptionStatuses(transactionId);
    for (const row of result.data?.flatMap((x) => x.lastTransactions ?? []) ?? []) {
      if (
        row.originalTransactionId !== requested.originalTransactionId ||
        !row.signedTransactionInfo
      )
        continue;
      const latest = await verifier.verifyAndDecodeTransaction(row.signedTransactionInfo),
        renewal = row.signedRenewalInfo
          ? await verifier.verifyAndDecodeRenewalInfo(row.signedRenewalInfo)
          : undefined;
      const planCode = latest.productId ? storeProducts('apple')[latest.productId] : undefined;
      if (
        !latest.originalTransactionId ||
        !latest.appAccountToken ||
        !latest.productId ||
        !planCode ||
        !latest.purchaseDate ||
        !latest.expiresDate ||
        latest.type !== 'Auto-Renewable Subscription'
      )
        throw new HTTPException(400, { message: 'This subscription is not supported.' });
      const endsAt = new Date(
        row.status === 4
          ? Math.max(latest.expiresDate, renewal?.gracePeriodExpiresDate ?? 0)
          : latest.expiresDate,
      );
      return {
        verifiedAt,
        provider: 'apple',
        environment,
        reference: latest.originalTransactionId,
        accountToken: latest.appAccountToken.toLowerCase(),
        productId: latest.productId,
        planCode,
        startsAt: new Date(latest.purchaseDate),
        endsAt,
        active:
          [1, 4].includes(row.status ?? 0) &&
          !latest.revocationDate &&
          !latest.isUpgraded &&
          endsAt.getTime() > Date.now(),
        autoRenew: renewal?.autoRenewStatus === 1,
      };
    }
  }
  throw new HTTPException(400, { message: 'The subscription could not be found.' });
}
export async function appleNotification(signed: string) {
  let failure: unknown;
  for (const environment of allowedStoreEnvironments()) {
    const { verifier } = await appleClient(environment);
    try {
      return await verifier.verifyAndDecodeNotification(signed);
    } catch (error) {
      failure = error;
    }
  }
  throw failure ?? new HTTPException(503, { message: 'App Store purchases are not configured.' });
}
export async function appleNotificationTransaction(signed: string) {
  let failure: unknown;
  for (const environment of allowedStoreEnvironments()) {
    const { verifier } = await appleClient(environment);
    try {
      return await verifier.verifyAndDecodeTransaction(signed);
    } catch (error) {
      failure = error;
    }
  }
  throw failure ?? new HTTPException(503, { message: 'App Store purchases are not configured.' });
}
