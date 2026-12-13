import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { verifyApplePurchase } from '../../integrations/apple-store.ts';
import { acknowledgeGooglePurchase, verifyGooglePurchase } from '../../integrations/google-play.ts';
import { currentAccess } from '../billing/access.ts';
import { googleAccountId, openReference, referenceHash, sealReference } from './crypto.ts';
import { allowedStoreEnvironments, storeEnvironment, storeProducts, storeReady } from './config.ts';
import type { StorePurchase, OrderedSubscription } from './schemas.ts';
type StoreAccount = {
  userId: string;
  accountToken: string;
  googleAccountId: string;
};
export async function storeAccount(user: string) {
  const token = randomUUID();
  return (
    await db.execute<StoreAccount>(
      sql`INSERT INTO app.store_accounts(user_id,account_token,google_account_id) VALUES(${user},${token},${googleAccountId(token)}) ON CONFLICT(user_id) DO UPDATE SET user_id=excluded.user_id RETURNING user_id AS "userId",account_token::text AS "accountToken",google_account_id AS "googleAccountId"`,
    )
  ).rows[0];
}
export async function mobileBilling(user: string) {
  const [account, access, subscriptions] = await Promise.all([
    storeAccount(user),
    currentAccess(user),
    db.execute(
      sql`SELECT id,provider,product_id AS "productId",active,auto_renew AS "autoRenew",ends_at AS "endsAt" FROM app.store_subscriptions WHERE user_id=${user} ORDER BY checked_at DESC LIMIT 20`,
    ),
  ]);
  return {
    ...account,
    access,
    environment: storeEnvironment(),
    apple: { enabled: storeReady('apple'), products: Object.keys(storeProducts('apple')) },
    google: {
      enabled: storeReady('google'),
      products: Object.keys(storeProducts('google')),
      packageName: process.env.GOOGLE_PLAY_PACKAGE_NAME?.trim(),
    },
    subscriptions: subscriptions.rows,
  };
}
export async function storeLimit(user: string) {
  const [row] = (
    await db.execute<{
      hits: number;
    }>(
      sql`INSERT INTO app.chat_limits(bucket_key,hits,expires_at) VALUES(${'store-verify:' + user},1,now()+interval '1 minute') ON CONFLICT(bucket_key) DO UPDATE SET hits=CASE WHEN app.chat_limits.expires_at<=now() THEN 1 ELSE app.chat_limits.hits+1 END,expires_at=CASE WHEN app.chat_limits.expires_at<=now() THEN excluded.expires_at ELSE app.chat_limits.expires_at END RETURNING hits`,
    )
  ).rows;
  if (row.hits > 20)
    throw new HTTPException(429, { message: 'Wait a minute before checking another purchase.' });
}
export async function confirmStorePurchase(user: string, input: StorePurchase) {
  await storeLimit(user);
  const value = await observeStorePurchase(input);
  const account = await storeAccount(user);
  if (
    value.accountToken !==
    (value.provider === 'apple' ? account.accountToken : account.googleAccountId)
  )
    throw new HTTPException(403, {
      message:
        'This purchase belongs to a different Schoaid account. Sign in to the original account to restore it.',
    });
  await saveVerifiedSubscription(value, user);
  if (value.provider === 'google' && value.active)
    await acknowledgeGooglePurchase(value.reference, value.productId);
  return { verified: true, ...(await currentAccess(user)) };
}
export async function saveVerifiedSubscription(value: OrderedSubscription, expectedUser?: string) {
  if (
    !Number.isFinite(value.startsAt.getTime()) ||
    !Number.isFinite(value.endsAt.getTime()) ||
    value.endsAt <= value.startsAt
  )
    throw new Error('Invalid subscription period.');
  const key =
    value.provider === 'apple'
      ? sql`account_token::text=${value.accountToken}`
      : sql`google_account_id=${value.accountToken}`;
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${value.provider + ':' + value.environment + ':' + referenceHash(value.reference)},41))`,
    );
    const [account] = (
      await tx.execute<StoreAccount>(
        sql`SELECT user_id AS "userId",account_token::text AS "accountToken",google_account_id AS "googleAccountId" FROM app.store_accounts WHERE ${key}`,
      )
    ).rows;
    if (!account) return false;
    if (expectedUser && account.userId !== expectedUser)
      throw new HTTPException(403, { message: 'Purchase ownership does not match.' });
    const [previous] = (
      await tx.execute<{
        id: string;
        user_id: string;
        starts_at: Date | string;
        ends_at: Date | string;
        checked_at: Date | string;
        verification_order: string;
        plan_code: string;
      }>(
        sql`SELECT id,user_id,starts_at,ends_at,checked_at,verification_order,plan_code FROM app.store_subscriptions WHERE provider=${value.provider} AND environment=${value.environment} AND reference_hash=${referenceHash(value.reference)} FOR UPDATE`,
      )
    ).rows;
    const timestamp = (date: Date | string) => (typeof date === 'string' ? new Date(date) : date);
    const old = previous
      ? {
          ...previous,
          starts_at: timestamp(previous.starts_at),
          ends_at: timestamp(previous.ends_at),
          checked_at: timestamp(previous.checked_at),
        }
      : undefined;
    if (old && old.user_id !== account.userId)
      throw new HTTPException(409, {
        message: 'This store subscription is already linked to another account.',
      });
    if (old && Number(old.verification_order) > value.verificationOrder) return true;
    let startsAt = value.startsAt;
    if (value.provider === 'google' && old) {
      startsAt =
        value.endsAt > old.ends_at && old.ends_at.getTime() <= Date.now() + 86400000
          ? old.ends_at
          : old.starts_at;
    }
    const [subscription] = (
      await tx.execute<{
        id: string;
      }>(
        sql`INSERT INTO app.store_subscriptions(user_id,provider,environment,reference_hash,reference_encrypted,product_id,plan_code,starts_at,ends_at,active,auto_renew,checked_at,verification_order) VALUES(${account.userId},${value.provider},${value.environment},${referenceHash(value.reference)},${sealReference(value.reference)},${value.productId},${value.planCode},${startsAt},${value.endsAt},${value.active},${value.autoRenew},${value.verifiedAt},${value.verificationOrder}) ON CONFLICT(provider,environment,reference_hash) DO UPDATE SET product_id=excluded.product_id,plan_code=excluded.plan_code,starts_at=excluded.starts_at,ends_at=excluded.ends_at,active=excluded.active,auto_renew=excluded.auto_renew,checked_at=excluded.checked_at,verification_order=excluded.verification_order,next_check_at=now()+interval '5 minutes' RETURNING id`,
      )
    ).rows;
    if (value.active && old && old.plan_code !== value.planCode && startsAt.getTime() <= Date.now())
      await tx.execute(
        sql`UPDATE app.plan_access_grants SET revoked_at=COALESCE(revoked_at,now()) WHERE store_subscription_id=${old.id} AND starts_at<>${startsAt} AND revoked_at IS NULL`,
      );
    if (value.active && value.replacedReference) {
      const replaced = await tx.execute<{
        id: string;
      }>(
        sql`UPDATE app.store_subscriptions SET active=false,auto_renew=false WHERE provider=${value.provider} AND environment=${value.environment} AND reference_hash=${referenceHash(value.replacedReference)} AND user_id=${account.userId} RETURNING id`,
      );
      for (const previous of replaced.rows)
        await tx.execute(
          sql`UPDATE app.plan_access_grants SET revoked_at=COALESCE(revoked_at,now()) WHERE store_subscription_id=${previous.id} AND revoked_at IS NULL`,
        );
    }
    if (value.active) {
      await tx.execute(
        sql`INSERT INTO app.plan_access_grants(user_id,plan_code,store_subscription_id,starts_at,ends_at) VALUES(${account.userId},${value.planCode},${subscription.id},${startsAt},${value.endsAt}) ON CONFLICT(store_subscription_id,starts_at) DO UPDATE SET plan_code=excluded.plan_code,ends_at=excluded.ends_at,revoked_at=NULL`,
      );
    } else
      await tx.execute(
        sql`UPDATE app.plan_access_grants SET revoked_at=COALESCE(revoked_at,now()) WHERE store_subscription_id=${subscription.id} AND revoked_at IS NULL`,
      );
    return true;
  });
}
export async function reconcileStoreSubscriptions() {
  const enabled = ['apple', 'google'].filter((x) => storeReady(x as 'apple' | 'google'));
  if (!enabled.length) return;
  const rows = (
    await db.execute<{
      id: string;
      provider: 'apple' | 'google';
      reference_encrypted: string;
    }>(
      sql`WITH due AS(SELECT id FROM app.store_subscriptions WHERE next_check_at<=now() AND ends_at>now()-interval '30 days' AND provider=ANY(${sql`ARRAY[${sql.join(
        enabled.map((value) => sql`${value}`),
        sql`, `,
      )}]::text[]`}) AND environment=ANY(${sql`ARRAY[${sql.join(
        allowedStoreEnvironments().map((value) => sql`${value}`),
        sql`, `,
      )}]::text[]`}) ORDER BY next_check_at LIMIT 8 FOR UPDATE SKIP LOCKED) UPDATE app.store_subscriptions s SET next_check_at=now()+interval '10 minutes' FROM due WHERE s.id=due.id RETURNING s.id,s.provider,s.reference_encrypted`,
    )
  ).rows;
  for (const row of rows) {
    try {
      const reference = openReference(row.reference_encrypted),
        verified = await observeStorePurchase(
          row.provider === 'apple'
            ? { provider: 'apple', transactionId: reference }
            : { provider: 'google', purchaseToken: reference },
        );
      await saveVerifiedSubscription(verified);
      if (verified.provider === 'google' && verified.active)
        await acknowledgeGooglePurchase(reference, verified.productId);
    } catch {
      console.error('Store reconciliation failed', row.id);
    }
  }
}

export async function observeStorePurchase(input: StorePurchase): Promise<OrderedSubscription> {
  const [ticket] = (
    await db.execute<{ order: string }>(
      sql`SELECT nextval('app.store_verification_order')::text AS "order"`,
    )
  ).rows;
  const value =
    input.provider === 'apple'
      ? await verifyApplePurchase(input.transactionId)
      : await verifyGooglePurchase(input.purchaseToken);
  return { ...value, verificationOrder: Number(ticket.order) };
}
