import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { db } from '../../db/client.ts';
import { priceRef,stripeApi } from '../../integrations/stripe.ts';
export const allowanceInput = z.object({ document: z.number().int().min(0).max(100), essay: z.number().int().min(0).max(100) });
const regionalPriceFields = z.object({
    planCode: z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/).default('premium'),
    code: z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/), market: z.string().regex(/^[A-Z]{2}$/).nullable(),
    currency: z.string().regex(/^[A-Z]{3}$/), provider: z.enum(['stripe', 'telebirr']), amount: z.number().int().positive().max(100000000),
    months: z.number().int().min(1).max(24), providerRef: z.string().regex(/^price_[A-Za-z0-9]+$/).nullable(), active: z.boolean(),
});
const validProviderPrice=(p:{provider:string;providerRef:string|null;currency:string;market:string|null})=>p.provider==='stripe'?!!p.providerRef:p.currency==='ETB'&&p.market==='ET'&&!p.providerRef;
export const regionalPriceInput=regionalPriceFields.refine(validProviderPrice,'Choose a valid provider price.');
export const createRegionalPriceInput=regionalPriceFields.omit({code:true}).refine(validProviderPrice,'Choose a valid provider price.');
export async function reviewAllowances() {
    const [setting] = (await db.execute<{
        value: z.infer<typeof allowanceInput>;
    }>(sql `SELECT value FROM app.product_settings WHERE key='premium_reviews'`)).rows;
    return allowanceInput.parse(setting?.value ?? { document: 2, essay: 2 });
}
export async function productSettings() {
    return { reviews: await reviewAllowances(), prices: (await db.execute(sql `SELECT code,plan_code AS "planCode",market,currency,provider,amount::text,months,provider_ref AS "providerRef",active FROM app.regional_prices ORDER BY provider,market NULLS LAST,currency`)).rows };
}
export async function saveAllowances(value: z.infer<typeof allowanceInput>, actor: string) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `INSERT INTO app.product_settings(key,value) VALUES('premium_reviews',${JSON.stringify(value)}::jsonb)
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id,details)
   VALUES(${actor},'reviews.allowance_changed','plan','premium',${JSON.stringify(value)}::jsonb)`);
    });
}
export async function saveRegionalPrice(value: z.infer<typeof regionalPriceInput>, actor: string, createOnly = false) {
    if (value.provider === 'stripe' && value.active) {
        if (!stripeApi)
            throw new HTTPException(503, { message: 'Configure Stripe before activating a regional card price.' });
        const actual = await stripeApi.prices.retrieve(value.providerRef!);
        const months = actual.recurring ? actual.recurring.interval_count * (actual.recurring.interval === 'year' ? 12 : actual.recurring.interval === 'month' ? 1 : 0) : 0;
        if (!actual.active || actual.unit_amount !== value.amount || actual.currency.toUpperCase() !== value.currency || months !== value.months)
            throw new HTTPException(400, { message: 'The amount, currency and period must match the active Stripe price.' });
    }
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${value.code},17))`);
        if (!(await tx.execute(sql `SELECT 1 FROM app.plans WHERE code=${value.planCode} FOR KEY SHARE`)).rows.length)
            throw new HTTPException(400, { message: 'Choose an existing plan.' });
        if (value.providerRef) {
            await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${value.providerRef},18))`);
            if (value.providerRef === priceRef && value.planCode !== 'premium' || (await tx.execute(sql `SELECT 1 FROM app.regional_prices WHERE provider_ref=${value.providerRef} AND plan_code<>${value.planCode} LIMIT 1`)).rows.length)
                throw new HTTPException(409, { message: 'This provider price already belongs to another plan.' });
        }
        const [existing] = (await tx.execute<{
            plan_code: string;
            provider: string;
            currency: string;
            amount: string;
            months: number;
            provider_ref: string | null;
        }>(sql `SELECT plan_code,provider,currency,amount::text,months,provider_ref FROM app.regional_prices WHERE code=${value.code} FOR UPDATE`)).rows;
        if (existing && createOnly)
            throw new HTTPException(409, { message: 'A price with this code already exists.' });
        if (existing && (existing.plan_code !== value.planCode || existing.provider !== value.provider || existing.currency !== value.currency || Number(existing.amount) !== value.amount || existing.months !== value.months || existing.provider_ref !== value.providerRef))
            throw new HTTPException(409, { message: 'Create a new price code to change its amount, currency, provider or period. Retire the old offer separately.' });
        await tx.execute(sql `INSERT INTO app.regional_prices(code,plan_code,market,currency,provider,amount,months,provider_ref,active)
   VALUES(${value.code},${value.planCode},${value.market},${value.currency},${value.provider},${value.amount},${value.months},${value.providerRef},${value.active})
   ON CONFLICT(code) DO UPDATE SET market=excluded.market,currency=excluded.currency,provider=excluded.provider,amount=excluded.amount,
    months=excluded.months,provider_ref=excluded.provider_ref,active=excluded.active`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'price.saved','regional_price',${value.code})`);
    });
}
