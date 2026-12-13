import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { randomBytes } from 'node:crypto';
import { db } from '../../db/client.ts';
import { stripePrice } from '../../integrations/stripe.ts';
import { telebirrCheckout,telebirrDirectEnabled,telebirrStatus } from '../../integrations/telebirr.ts';
import { currentAccess } from './access.ts';
import { paginate, type PageQuery } from '../../routes/pagination.ts';
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Order = {
    id: string;
    customer_id: string;
    merchant_account_id: string;
    order_ref: string;
    plan_code: string;
    expected_amount_minor: string;
    period_months: number;
    created_at: Date;
    expires_at: Date;
    status: string;
};
type PaymentEvidence = {
    reference: string;
    amount: number;
    paidAt: string;
    evidence: string;
};
function telebirrPrice() {
    const amount = Number(process.env.TELEBIRR_PRICE_MINOR);
    const months = Number(process.env.TELEBIRR_ACCESS_MONTHS) || 1;
    if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isInteger(months) || months < 1 || months > 24)
        return null;
    return { amount, months, currency: 'ETB' };
}
export const manualRecipient = () => process.env.TELEBIRR_MANUAL_RECIPIENT?.trim() || '';
export async function billingPlans() {
    const local = telebirrPrice();
    return {
        stripe: await stripePrice().catch(() => null), telebirr: local,
        regional: (await db.execute(sql `SELECT code,plan_code AS "planCode",(SELECT name FROM app.plans WHERE code=plan_code) AS "planName",market,currency,provider,amount::text,months FROM app.regional_prices WHERE active ORDER BY market NULLS LAST,currency`)).rows,
        direct: Boolean(local && telebirrDirectEnabled()), manual: Boolean(local && manualRecipient()), recipient: manualRecipient()
    };
}
export async function billingHistory(user: string, query: PageQuery) {
    const [access, orders, subscriptions,storeSubscriptions] = await Promise.all([
        currentAccess(user),
        paginate(sql `SELECT o.id,o.order_ref AS ref,o.status,o.expected_amount_minor::text AS amount,o.currency,
      o.period_months AS months,(SELECT a.channel FROM app.payment_attempts a WHERE a.order_id=o.id ORDER BY a.created_at LIMIT 1) AS channel,o.expires_at AS "expiresAt",o.created_at AS "createdAt",
      p.status AS "proofStatus",p.review_reason AS "reviewReason"
      FROM app.payment_orders o LEFT JOIN LATERAL (
        SELECT status,review_reason FROM app.payment_proofs WHERE order_id=o.id ORDER BY created_at DESC LIMIT 1
      ) p ON true WHERE o.customer_id=${user}`, query, sql`"createdAt" DESC, id`),
        db.execute(sql `SELECT status,"periodEnd" AS "endsAt","cancelAtPeriodEnd" AS "cancelAtEnd"
      FROM public.subscription WHERE "referenceId"=${user} AND plan LIKE 'premium%'
      AND status IN ('active','trialing','past_due','unpaid') ORDER BY "periodEnd" DESC LIMIT 4`),
        db.execute(sql`SELECT id,provider,product_id AS "productId",active,auto_renew AS "autoRenew",ends_at AS "endsAt" FROM app.store_subscriptions WHERE user_id=${user} ORDER BY checked_at DESC LIMIT 20`),
    ]);
    return { access, orders, subscriptions: subscriptions.rows,storeSubscriptions:storeSubscriptions.rows };
}
export async function createOrder(user: string, key: string, channel: 'manual' | 'direct', locale: 'en' | 'am', priceCode?: string) {
    const [selected] = priceCode ? (await db.execute<{
        amount: string;
        months: number;
        plan_code: string;
    }>(sql `SELECT amount::text,months,plan_code FROM app.regional_prices WHERE code=${priceCode} AND active AND provider='telebirr'`)).rows : [];
    if (priceCode && !selected)
        throw new HTTPException(400, { message: 'Choose an available Telebirr price.' });
    const planCode = selected?.plan_code ?? 'premium';
    const price = selected ? { amount: Number(selected.amount), months: selected.months, currency: 'ETB' } : telebirrPrice();
    if (!price || (channel === 'manual' ? !manualRecipient() : !telebirrDirectEnabled())) {
        throw new HTTPException(503, { message: 'This payment method is temporarily unavailable.' });
    }
    const environment = process.env.TELEBIRR_ENVIRONMENT === 'live' ? 'live' : 'test';
    const accountKey = process.env.TELEBIRR_MERCHANT_CODE?.trim() || 'manual-telebirr';
    const result = await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${user},6))`);
        const recurring = await tx.execute(sql `SELECT 1 FROM public.subscription WHERE "referenceId"=${user}
      AND status IN ('active','trialing','past_due') LIMIT 1`);
        if (recurring.rows.length)
            throw new HTTPException(409, { message: 'Manage your active card subscription first.' });
        if ((await tx.execute(sql`SELECT 1 FROM app.store_subscriptions WHERE user_id=${user} AND auto_renew AND ends_at>now() LIMIT 1`)).rows.length)
            throw new HTTPException(409,{message:'Manage your active store subscription first.'});
        const [merchant] = (await tx.execute<{
            id: string;
        }>(sql `
      INSERT INTO app.merchant_accounts (provider,environment,account_key,enabled) VALUES ('telebirr',${environment},${accountKey},true)
      ON CONFLICT(provider,environment,account_key) DO UPDATE SET enabled=true RETURNING id`)).rows;
        await tx.execute(sql `UPDATE app.plan_prices SET active=false WHERE merchant_account_id=${merchant.id}
      AND provider='telebirr' AND plan_code=${planCode} AND active AND (amount_minor<>${price.amount} OR period_months<>${price.months})`);
        let [offer] = (await tx.execute<{
            id: string;
        }>(sql `SELECT id FROM app.plan_prices WHERE merchant_account_id=${merchant.id}
      AND plan_code=${planCode} AND billing_type='prepaid' AND active AND period_months=${price.months}`)).rows;
        if (!offer)
            [offer] = (await tx.execute<{
                id: string;
            }>(sql `INSERT INTO app.plan_prices
      (plan_code,merchant_account_id,provider,market_country,currency,amount_minor,period_months,billing_type)
      VALUES (${planCode},${merchant.id},'telebirr','ET','ETB',${price.amount},${price.months},'prepaid')
      ON CONFLICT (plan_code,merchant_account_id,market_country,currency,period_months) WHERE active
      DO UPDATE SET active=true RETURNING id`)).rows;
        const ref = `ES${randomBytes(12).toString('hex')}`;
        const [order] = (await tx.execute<Order>(sql `INSERT INTO app.payment_orders
      (customer_id,price_id,plan_code,merchant_account_id,order_ref,checkout_key,expected_amount_minor,currency,period_months,expires_at)
      VALUES (${user},${offer.id},${planCode},${merchant.id},${ref},${key},${price.amount},'ETB',${price.months},
        now()+CASE WHEN ${channel}='direct' THEN interval '40 minutes' ELSE interval '48 hours' END)
      ON CONFLICT(customer_id,checkout_key) DO UPDATE SET checkout_key=excluded.checkout_key RETURNING *`)).rows;
        if (order.status !== 'pending' || new Date(order.expires_at) < new Date()) {
            throw new HTTPException(409, { message: 'Start a new payment order.' });
        }
        if (order.plan_code !== planCode || Number(order.expected_amount_minor) !== price.amount || order.period_months !== price.months)
            throw new HTTPException(409, { message: 'Start a new payment order when changing the selected price.' });
        let [attempt] = (await tx.execute<{
            id: string;
            channel: string;
            checkout_url: string | null;
        }>(sql `
      SELECT id,channel,checkout_url FROM app.payment_attempts WHERE order_id=${order.id} ORDER BY created_at LIMIT 1`)).rows;
        if (attempt && attempt.channel !== channel)
            throw new HTTPException(409, { message: 'Use the payment method already selected.' });
        if (!attempt)
            [attempt] = (await tx.execute<{
                id: string;
                channel: string;
                checkout_url: string | null;
            }>(sql `
      INSERT INTO app.payment_attempts (order_id,merchant_account_id,channel,merchant_order_ref)
      VALUES (${order.id},${merchant.id},${channel},${channel === 'direct' ? order.order_ref : null}) RETURNING id,channel,checkout_url`)).rows;
        return { order, attempt };
    });
    const { order, attempt } = result;
    if (channel === 'manual')
        return {
            id: order.id, ref: order.order_ref, url: null, amount: Number(order.expected_amount_minor), recipient: manualRecipient()
        };
    const url = attempt.checkout_url || await telebirrCheckout(order.order_ref, Number(order.expected_amount_minor), locale);
    await db.execute(sql `UPDATE app.payment_attempts SET checkout_url=${url} WHERE id=${attempt.id}`);
    return {
        id: order.id, ref: order.order_ref, url, amount: Number(order.expected_amount_minor), recipient: ''
    };
}
export async function submitProof(owner: string, orderId: string, reference: string | undefined, fileId: string | undefined) {
    return db.transaction(async (tx) => {
        const [allow] = (await tx.execute<{
            id: string;
        }>(sql `SELECT a.id FROM app.payment_attempts a JOIN app.payment_orders o ON o.id=a.order_id
      WHERE a.channel='manual' AND o.id=${orderId} AND o.customer_id=${owner} AND o.status='pending' AND o.expires_at>=now() FOR UPDATE OF o`)).rows;
        if (!allow)
            throw new HTTPException(404, { message: 'This manual payment order is unavailable.' });
        const pending = await tx.execute(sql `SELECT 1 FROM app.payment_proofs WHERE order_id=${orderId} AND status IN ('submitted','auto_check','needs_review')`);
        if (pending.rows.length)
            throw new HTTPException(409, { message: 'Your receipt is already in review.' });
        if (fileId) {
            const file = await tx.execute(sql `UPDATE app.files SET expires_at=NULL WHERE id=${fileId} AND uploaded_by=${owner}
        AND status='ready' AND purpose='payment_proof' AND expires_at>=now() RETURNING id`);
            if (!file.rows.length)
                throw new HTTPException(400, { message: 'Upload your receipt again.' });
        }
        const [proof] = (await tx.execute<{
            id: string;
        }>(sql `INSERT INTO app.payment_proofs
      (attempt_id,order_id,submitted_ref,file_id,status,review_reason)
      VALUES (${allow.id},${orderId},${reference ?? null},${fileId ?? null},
        ${fileId ? 'auto_check' : 'needs_review'},'Match against merchant records') RETURNING id`)).rows;
        if (fileId)
            await tx.execute(sql `INSERT INTO app.outbox_jobs (kind,idempotency_key,payload)
      VALUES ('receipt_ocr',${`ocr:${proof.id}`},${JSON.stringify({ proofId: proof.id, fileId })}::jsonb) ON CONFLICT DO NOTHING`);
        return proof;
    });
}
async function settle(tx: Tx, order: Order, attemptId: string, evidence: PaymentEvidence, manual?: {
    proofId: string;
    actor: string;
}) {
    if (evidence.amount !== Number(order.expected_amount_minor)
        || new Date(evidence.paidAt) < new Date(new Date(order.created_at).getTime() - 60000)
        || new Date(evidence.paidAt) > new Date(order.expires_at)
        || new Date(evidence.paidAt) > new Date(Date.now() + 60000))
        return false;
    const result = await tx.execute(sql `INSERT INTO app.payment_settlements
    (order_id,attempt_id,merchant_account_id,channel,proof_id,official_transaction_ref,verified_via,evidence_ref,verified_by,amount_minor,currency,paid_at)
    VALUES (${order.id},${attemptId},${order.merchant_account_id},${manual ? 'manual' : 'direct'},${manual?.proofId ?? null},
      ${evidence.reference},${manual ? 'merchant_statement' : 'provider_api'},${evidence.evidence},${manual?.actor ?? null},${evidence.amount},'ETB',${evidence.paidAt})
    ON CONFLICT DO NOTHING RETURNING order_id`);
    if (!result.rows.length)
        return false;
    await tx.execute(sql `UPDATE app.payment_orders SET status='paid' WHERE id=${order.id}`);
    await tx.execute(sql `UPDATE app.payment_attempts SET status='verified' WHERE id=${attemptId}`);
    await tx.execute(sql `WITH start_time AS (
    SELECT GREATEST(now(),COALESCE(max(ends_at),now())) AS begins
    FROM app.plan_access_grants WHERE user_id=${order.customer_id} AND plan_code=${order.plan_code} AND revoked_at IS NULL
  ) INSERT INTO app.plan_access_grants (user_id,plan_code,telebirr_order_id,starts_at,ends_at)
    SELECT ${order.customer_id},${order.plan_code},${order.id},begins,begins+make_interval(months=>${order.period_months}) FROM start_time`);
    await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id)
    VALUES (${manual?.actor ?? null},'payment.confirmed','payment_order',${order.id})`);
    await tx.execute(sql `INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES
    ('payment_notice',${'paid:' + order.id},jsonb_build_object('userId',${order.customer_id}::text,'orderRef',${order.order_ref}::text,'status','paid')) ON CONFLICT DO NOTHING`);
    return true;
}
export async function reconcileTelebirr(ref: string, user?: string) {
    const [order] = (await db.execute<Order & {
        attemptId: string;
    }>(sql `SELECT o.*,a.id AS "attemptId"
    FROM app.payment_orders o JOIN app.payment_attempts a ON a.order_id=o.id AND a.channel='direct'
    WHERE o.order_ref=${ref} AND (${user ?? null}::text IS NULL OR o.customer_id=${user ?? null}) LIMIT 1`)).rows;
    if (!order)
        throw new HTTPException(404, { message: 'Payment order not found.' });
    if (['paid', 'refunded', 'cancelled'].includes(order.status))
        return { status: order.status };
    const verified = await telebirrStatus(ref);
    if (!verified)
        return { status: 'pending' };
    return db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${order.customer_id},6))`);
        const [locked] = (await tx.execute<Order>(sql `SELECT * FROM app.payment_orders WHERE id=${order.id} FOR UPDATE`)).rows;
        if (['paid', 'refunded', 'cancelled'].includes(locked.status))
            return { status: locked.status };
        const success = await settle(tx, locked, order.attemptId, { ...verified, evidence: ref });
        if (!success) {
            await tx.execute(sql `UPDATE app.payment_attempts SET status='requires_reconciliation' WHERE id=${order.attemptId}`);
            await tx.execute(sql `INSERT INTO app.payment_reconciliation(order_id,reference,amount,reason)
        VALUES(${order.id},${verified.reference},${verified.amount},'Provider amount, time, or transaction reference needs reconciliation') ON CONFLICT DO NOTHING`);
        }
        return { status: success ? 'paid' : 'requires_reconciliation' };
    });
}
export async function paymentQueue(canRead: boolean) {
    return (await db.execute(sql `SELECT p.id,p.order_id AS "orderId",CASE WHEN ${canRead} THEN p.submitted_ref END AS "submittedRef",CASE WHEN ${canRead} THEN p.file_id END AS "fileId",
    p.status,p.review_reason AS reason,CASE WHEN ${canRead} THEN p.extracted_fields END AS fields,o.order_ref AS ref,o.expected_amount_minor::text AS amount,
    o.currency,u.name AS customer,p.created_at AS "createdAt"
    FROM app.payment_proofs p JOIN app.payment_orders o ON o.id=p.order_id JOIN public."user" u ON u.id=o.customer_id
    ORDER BY CASE WHEN p.status='needs_review' THEN 0 ELSE 1 END,p.created_at DESC LIMIT 100`)).rows;
}
export async function paymentProofFile(proofId: string) {
    const [proof] = (await db.execute<{
        file_id: string | null;
    }>(sql `SELECT file_id FROM app.payment_proofs WHERE id=${proofId}`)).rows;
    if (!proof?.file_id)
        throw new HTTPException(404, { message: 'Receipt file not found.' });
    return proof.file_id;
}
export async function decideProof(proofId: string, actor: string, decision: 'approve' | 'reject' | 'request_new_proof', note: string, evidence?: PaymentEvidence) {
    await db.transaction(async (tx) => {
        const [owner] = (await tx.execute<{
            customer_id: string;
            order_id: string;
        }>(sql `
      SELECT o.customer_id,p.order_id FROM app.payment_proofs p JOIN app.payment_orders o ON o.id=p.order_id WHERE p.id=${proofId}
    `)).rows;
        if (!owner)
            throw new HTTPException(404, { message: 'Payment proof not found.' });
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${owner.customer_id},6))`);
        const [order] = (await tx.execute<Order>(sql `SELECT * FROM app.payment_orders WHERE id=${owner.order_id} FOR UPDATE`)).rows;
        const [proof] = (await tx.execute<{
            attempt_id: string;
            status: string;
        }>(sql `
      SELECT attempt_id,status FROM app.payment_proofs WHERE id=${proofId} FOR UPDATE`)).rows;
        if (!proof || !['auto_check', 'submitted', 'needs_review'].includes(proof.status)) {
            throw new HTTPException(409, { message: 'This receipt is no longer awaiting a decision.' });
        }
        if (order.customer_id === actor)
            throw new HTTPException(403, { message: 'Another reviewer must check your receipt.' });
        if (decision === 'approve') {
            if (order.status !== 'pending' || !evidence || !await settle(tx, order, proof.attempt_id, evidence, { proofId, actor })) {
                throw new HTTPException(409, { message: 'The merchant amount, date, or transaction reference does not match an unused payment for this order.' });
            }
        }
        await tx.execute(sql `INSERT INTO app.payment_review_decisions(proof_id,reviewer_id,decision,reason_code,note)
      VALUES (${proofId},${actor},${decision},${decision === 'approve' ? 'merchant_statement_matched' : 'manual_review'},${note})`);
        await tx.execute(sql `UPDATE app.payment_proofs SET status=${decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'needs_new_proof'},
      review_reason=${note} WHERE id=${proofId}`);
        await tx.execute(sql `UPDATE app.files SET expires_at=now()+interval '30 days' WHERE id=(SELECT file_id FROM app.payment_proofs WHERE id=${proofId})`);
    });
}
