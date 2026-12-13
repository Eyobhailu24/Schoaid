import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
export const planInput = z.object({ code: z.string().regex(/^[a-z][a-z0-9_-]{1,39}$/), name: z.string().trim().min(2).max(100), features: z.array(z.enum(['premium_guides', 'document_reviews', 'essay_reviews', 'application_roadmaps'])).max(4) });
export const createPlanInput=planInput.omit({code:true});
export type BillingCollection = 'plans' | 'prices' | 'adjustments' | 'reconciliation' | 'orders';
function billingSource(kind: BillingCollection) {
    if (kind === 'plans')
        return sql `SELECT code AS id,code,name,ARRAY(SELECT feature_code FROM app.plan_features WHERE plan_code=code ORDER BY feature_code) AS features FROM app.plans`;
    if (kind === 'prices')
        return sql `SELECT r.code AS id,r.code,p.name,p.name AS "planName",r.plan_code AS "planCode",r.market,r.currency,r.provider,r.amount::text,r.months,r.provider_ref AS "providerRef",r.active FROM app.regional_prices r JOIN app.plans p ON p.code=r.plan_code`;
    if (kind === 'adjustments')
        return sql `SELECT a.id,a.reference AS ref,a.kind,a.amount::text,a.currency,a.note,a.created_at AS "createdAt",u.name AS customer FROM app.payment_adjustments a JOIN public."user" u ON u.id=a.user_id`;
    if (kind === 'orders')
        return sql `SELECT id,order_ref AS ref,expected_amount_minor::text AS amount,currency FROM app.payment_orders WHERE status='paid'`;
    return sql `SELECT r.id,o.order_ref AS ref,r.reason,r.status,r.resolution,r.created_at AS "createdAt" FROM app.payment_reconciliation r JOIN app.payment_orders o ON o.id=r.order_id`;
}
export function billingList(kind: BillingCollection, query: ListQuery) {
    const sorts = kind === 'plans' ? ['name', 'code'] : kind === 'prices' ? ['name', 'market', 'currency', 'provider', 'months'] : kind === 'orders' ? ['ref'] : kind === 'adjustments' ? ['ref', 'kind', 'customer', 'currency', 'createdAt'] : ['ref', 'status', 'createdAt'];
    const search = kind === 'plans' ? ['name', 'code'] : kind === 'prices' ? ['name', 'market', 'currency', 'provider', 'months'] : kind === 'orders' ? ['ref'] : kind === 'adjustments' ? ['ref', 'customer', 'note'] : ['ref', 'reason'];
    return listPage(billingSource(kind), query, sorts, search, kind === 'reconciliation' ? 'status' : undefined);
}
export async function billingItem(kind: BillingCollection, id: string) { const [item] = (await db.execute(sql `SELECT * FROM (${billingSource(kind)}) records WHERE id::text=${id}`)).rows; if (!item)
    throw new HTTPException(404, { message: 'Item not found.' }); return item; }
export async function savePlan(input: z.infer<typeof planInput>, actor: string, createOnly = false) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${'plan:' + input.code},25))`);
        if (createOnly && (await tx.execute(sql `SELECT 1 FROM app.plans WHERE code=${input.code}`)).rows.length)
            throw new HTTPException(409, { message: 'A plan with this code already exists.' });
        await tx.execute(sql `INSERT INTO app.plans(code,name) VALUES(${input.code},${input.name}) ON CONFLICT(code) DO UPDATE SET name=excluded.name`);
        await tx.execute(sql `DELETE FROM app.plan_features WHERE plan_code=${input.code}`);
        for (const feature of new Set(input.features))
            await tx.execute(sql `INSERT INTO app.plan_features(plan_code,feature_code) VALUES(${input.code},${feature})`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'plan.saved','plan',${input.code})`);
    });
    return { id: input.code };
}
export async function deleteBilling(kind: 'plans' | 'prices', id: string, actor: string) {
    await db.transaction(async (tx) => {
        if (kind === 'prices') {
            const result = await tx.execute(sql `UPDATE app.regional_prices SET active=false WHERE code=${id} RETURNING code`);
            if (!result.rows.length)
                throw new HTTPException(404, { message: 'Price not found.' });
        }
        else {
            if (['premium', 'free'].includes(id))
                throw new HTTPException(409, { message: 'Built-in plans cannot be deleted.' });
            if (!(await tx.execute(sql `SELECT 1 FROM app.plans WHERE code=${id} FOR UPDATE`)).rows.length)
                throw new HTTPException(404, { message: 'Plan not found.' });
            if ((await tx.execute(sql `SELECT 1 FROM app.plan_prices WHERE plan_code=${id} UNION ALL SELECT 1 FROM app.regional_prices WHERE plan_code=${id} UNION ALL SELECT 1 FROM app.plan_access_grants WHERE plan_code=${id} LIMIT 1`)).rows.length)
                throw new HTTPException(409, { message: 'This plan has prices or access history and cannot be deleted.' });
            await tx.execute(sql `DELETE FROM app.plan_features WHERE plan_code=${id}`);
            await tx.execute(sql `DELETE FROM app.plans WHERE code=${id}`);
        }
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},${kind === 'prices' ? 'price.retired' : 'plan.deleted'},${kind},${id})`);
    });
}
