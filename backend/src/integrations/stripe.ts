import { stripe } from '@better-auth/stripe';
import { APIError } from 'better-auth/api';
import { sql } from 'drizzle-orm';
import Stripe from 'stripe';
import { db } from '../db/client.ts';
export const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim() && process.env.STRIPE_PRICE_ID?.trim());
export const stripeApi = stripeEnabled ? new Stripe(process.env.STRIPE_SECRET_KEY!.trim(), { timeout: 8000, maxNetworkRetries: 1 }) : undefined;
export const priceRef = process.env.STRIPE_PRICE_ID?.trim() || '';
let cached: {
    expires: number;
    price: {
        amount: number;
        currency: string;
        months: number;
    };
} | undefined;
export async function stripePrice() {
    if (!stripeApi)
        return null;
    if (cached && cached.expires > Date.now())
        return cached.price;
    const price = await stripeApi.prices.retrieve(priceRef);
    const repeat = price.recurring;
    if (!price.active || price.unit_amount === null || !repeat || !['year', 'month'].includes(repeat.interval))
        return null;
    const value = { amount: price.unit_amount, currency: price.currency.toUpperCase(), months: repeat.interval_count * (repeat.interval === 'year' ? 12 : 1) };
    cached = { expires: Date.now() + 300000, price: value };
    return value;
}
async function projectStripe({ subscription, event }: {
    subscription: {
        referenceId: string;
        stripeSubscriptionId?: string;
    };
    event: Stripe.Event;
}) {
    if (!stripeApi || !subscription.stripeSubscriptionId)
        return;
    const ref = subscription.stripeSubscriptionId;
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${ref},5))`);
        const actual = await stripeApi.subscriptions.retrieve(ref);
        const prices = (await tx.execute<{
            provider_ref: string;
            plan_code: string;
        }>(sql `SELECT provider_ref,plan_code FROM app.regional_prices WHERE provider='stripe'`)).rows;
        const approved = new Set([priceRef, ...prices.map(row => row.provider_ref)]);
        const item = actual.items.data.find((item) => approved.has(item.price.id));
        const planCode = item?.price.id === priceRef ? 'premium' : prices.find(row => row.provider_ref === item?.price.id)?.plan_code;
        const blocked = (await tx.execute(sql `SELECT 1 FROM app.payment_adjustments WHERE stripe_ref=${ref} AND (access_period_end IS NULL OR access_period_end>now())
      AND (kind='refund' OR (kind='dispute' AND NOT EXISTS(SELECT 1 FROM app.payment_adjustments restored WHERE restored.stripe_ref=${ref}
        AND restored.kind='dispute_won' AND restored.note=app.payment_adjustments.note AND restored.created_at>app.payment_adjustments.created_at))) LIMIT 1`)).rows.length > 0;
        const active = !blocked && Boolean(item) && ['active', 'trialing'].includes(actual.status);
        const accountKey = process.env.STRIPE_ACCOUNT_KEY?.trim() || 'primary';
        const environment = event.livemode ? 'live' : 'test';
        const [account] = (await tx.execute<{
            id: string;
        }>(sql `
      INSERT INTO app.merchant_accounts (provider,environment,account_key,enabled)
      VALUES ('stripe',${environment},${accountKey},true) ON CONFLICT(provider,environment,account_key)
      DO UPDATE SET enabled=true RETURNING id
    `)).rows;
        const eventRow = await tx.execute(sql `
      INSERT INTO app.billing_events (merchant_account_id,provider_event_key,event_type,provider_object_ref,processed_at)
      VALUES (${account.id},${event.id},${event.type},${ref},now())
      ON CONFLICT (merchant_account_id,provider_event_key) DO NOTHING RETURNING id
    `);
        if (!eventRow.rows.length)
            return;
        if (active && planCode && item && item.current_period_end > item.current_period_start) {
            await tx.execute(sql `
        INSERT INTO app.plan_access_grants (user_id,plan_code,stripe_account_id,stripe_subscription_ref,starts_at,ends_at)
        VALUES (${subscription.referenceId},${planCode},${account.id},${ref},
          to_timestamp(${item.current_period_start}),to_timestamp(${item.current_period_end}))
        ON CONFLICT(stripe_account_id,stripe_subscription_ref) DO UPDATE
        SET plan_code=EXCLUDED.plan_code,starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,revoked_at=NULL
        WHERE app.plan_access_grants.user_id=EXCLUDED.user_id
      `);
        }
        else {
            await tx.execute(sql `UPDATE app.plan_access_grants SET revoked_at=COALESCE(revoked_at,now())
        WHERE stripe_account_id=${account.id} AND stripe_subscription_ref=${ref}`);
        }
    });
}
export function stripePlugins() {
    if (!stripeApi)
        return [];
    return [stripe({
            stripeClient: stripeApi,
            stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!.trim(),
            onEvent: stripeAdjustment,
            subscription: {
                enabled: true,
                plans: async () => [{ name: 'premium', priceId: priceRef }, ...(await db.execute<{
                        code: string;
                        provider_ref: string;
                    }>(sql `
        SELECT code,provider_ref FROM app.regional_prices WHERE provider='stripe'`)).rows.map(row => ({ name: 'premium-' + row.code, priceId: row.provider_ref }))],
                requireEmailVerification: true,
                authorizeReference: async ({ user, referenceId }) => user.id === referenceId,
                getCheckoutSessionParams: async ({ user, subscription }) => {
                    if((await db.execute(sql`SELECT 1 FROM app.store_subscriptions WHERE user_id=${user.id} AND auto_renew AND ends_at>now() LIMIT 1`)).rows.length)
                        throw new APIError('BAD_REQUEST',{message:'Manage your active store subscription first.'});
                    if (subscription.plan.startsWith('premium-')) {
                        const available = await db.execute(sql `SELECT 1 FROM app.regional_prices WHERE code=${subscription.plan.slice(8)} AND provider='stripe' AND active`);
                        if (!available.rows.length)
                            throw new APIError('BAD_REQUEST', { message: 'This price is no longer available for checkout.' });
                    }
                    const result = await db.execute(sql `SELECT 1 FROM app.plan_access_grants
          WHERE user_id=${user.id} AND telebirr_order_id IS NOT NULL AND revoked_at IS NULL AND ends_at>now() LIMIT 1`);
                    if (result.rows.length)
                        throw new APIError('BAD_REQUEST', { message: 'Use your prepaid access until it expires.' });
                    return { options: { idempotencyKey: `subscription-${subscription.id}` } };
                },
                onSubscriptionComplete: projectStripe,
                onSubscriptionCreated: projectStripe,
                onSubscriptionUpdate: projectStripe,
                onSubscriptionDeleted: projectStripe,
            },
        })];
}
async function stripeAdjustment(event: Stripe.Event) {
    if (!stripeApi || !['charge.refunded', 'charge.dispute.created', 'charge.dispute.closed'].includes(event.type))
        return;
    const isRefund = event.type === 'charge.refunded';
    const dispute = !isRefund ? event.data.object as Stripe.Dispute : undefined;
    if (dispute && event.type === 'charge.dispute.closed' && dispute.status !== 'won')
        return;
    const charge = isRefund ? event.data.object as Stripe.Charge : await stripeApi.charges.retrieve(typeof dispute!.charge === 'string' ? dispute!.charge : dispute!.charge.id);
    if (isRefund && !charge.refunded)
        return; // Full refunds revoke the access period.
    const payment = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
    if (!payment)
        return;
    const payments = await stripeApi.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: payment }, limit: 100 });
    for (const record of payments.data) {
        const invoice = await stripeApi.invoices.retrieve(typeof record.invoice === 'string' ? record.invoice : record.invoice.id);
        const raw = invoice.parent?.subscription_details?.subscription;
        const ref = typeof raw === 'string' ? raw : raw?.id;
        if (!ref)
            continue;
        const [subscription] = (await db.execute<{
            referenceId: string;
        }>(sql `SELECT "referenceId" FROM public.subscription WHERE "stripeSubscriptionId"=${ref} LIMIT 1`)).rows;
        if (!subscription)
            continue;
        const kind = isRefund ? 'refund' : event.type === 'charge.dispute.closed' ? 'dispute_won' : 'dispute';
        await db.execute(sql `INSERT INTO app.payment_adjustments(stripe_ref,user_id,kind,reference,amount,currency,note,access_period_end)
   VALUES(${ref},${subscription.referenceId},${kind},${event.id + ':' + ref},${charge.amount},${charge.currency.toUpperCase()},
     ${dispute?.id ?? charge.id},to_timestamp(${Math.max(invoice.period_end, ...invoice.lines.data.map(line => line.period.end))})) ON CONFLICT DO NOTHING`);
        await projectStripe({ subscription: { ...subscription, stripeSubscriptionId: ref }, event });
    }
}
