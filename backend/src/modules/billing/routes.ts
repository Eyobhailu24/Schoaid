import { Hono } from 'hono';
import { createCode } from '../../db/identifiers.ts';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { pageQuery, pageResponse } from '../../routes/pagination.ts';
import { registerRoute } from '../../routes/register.ts';
import { billingItem,billingList,deleteBilling,planInput,savePlan,createPlanInput,} from './admin-service.ts';
import { billingOperations,recordAdjustment,resolveReconciliation,} from './operations.ts';
import { adjustment,id,orderInput,ownBilling,proofInput,reconciliation,staff,} from './schemas.ts';
import { billingHistory,billingPlans,createOrder,reconcileTelebirr,submitProof,} from './service.ts';
import { allowanceInput,productSettings,regionalPriceInput,saveAllowances,saveRegionalPrice,createRegionalPriceInput,} from './settings.ts';
export const billingRoutes = new Hono();
const route = registerRoute(billingRoutes);
route({
    method: 'post', path: '/admin/billing/plans', summary: 'Create a plan with an automatically generated identifier', input: createPlanInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, staff, 'billing.manage_plans');
    return c.json(await savePlan({...await body(c, createPlanInput),code:createCode('plan')}, actor.id, true));
});
route({
    method: 'post', path: '/admin/billing/prices', summary: 'Create a regional price with an automatically generated identifier', input: createRegionalPriceInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, staff, 'billing.manage_plans'), input = {...await body(c, createRegionalPriceInput),code:createCode('price')};
    await saveRegionalPrice(input, actor.id, true);
    return c.json({ id: input.code });
});
for (const kind of [
    'plans',
    'prices',
    'adjustments',
    'reconciliation',
    'orders',
] as const) {
    const permission = ['plans', 'prices'].includes(kind)
        ? 'billing.manage_plans'
        : 'payments.refund';
    const parameter = ['plans', 'prices'].includes(kind) ? 'code' : 'id';
    route({
        method: 'get',
        path: `/admin/billing/${kind}/list`,
        summary: `Search billing ${kind}`,
        query: listQuery,
        authenticated: true,
    }, async (c) => {
        await requireUser(c, staff, permission);
        return c.json(await billingList(kind, valid(listQuery, c.req.query())));
    });
    route({
        method: 'get',
        path: `/admin/billing/${kind}/:${parameter}`,
        summary: `Read billing ${kind}`,
        authenticated: true,
    }, async (c) => {
        await requireUser(c, staff, permission);
        return c.json(await billingItem(kind, valid(z.string().min(1).max(128), c.req.param(parameter))));
    });
    if (kind === 'plans' || kind === 'prices')
        route({
            method: 'delete',
            path: `/admin/billing/${kind}/:code`,
            summary: kind === 'prices'
                ? 'Retire a price'
                : 'Delete an unused custom plan',
            authenticated: true,
        }, async (c) => {
            const actor = await requireUser(c, staff, permission);
            await deleteBilling(kind, valid(z.string().min(1).max(128), c.req.param('code')), actor.id);
            return c.json({ saved: true });
        });
}
route({
    method: 'put',
    path: '/admin/billing/plans',
    summary: 'Create or update a plan and its features',
    input: planInput,
    authenticated: true,
}, async (c) => {
    const actor = await requireUser(c, staff, 'billing.manage_plans');
    return c.json(await savePlan(await body(c, planInput), actor.id));
});
route({
    method: 'get',
    path: '/billing/plans',
    summary: 'Read available plan prices and payment methods',
    authenticated: false,
}, async (c) => c.json(await billingPlans()));
route({
    method: 'get',
    path: '/billing',
    summary: 'Read your payments and access',
    query:pageQuery, response:z.object({orders:pageResponse,access:z.unknown(),subscriptions:z.array(z.unknown()),storeSubscriptions:z.array(z.unknown())}),
    authenticated: true,
}, async (c) => {
    const user = await requireUser(c, ownBilling);
    return c.json(await billingHistory(user.id, valid(pageQuery,c.req.query())));
});
route({
    method: 'post',
    path: '/billing/orders',
    summary: 'Create a prepaid Telebirr order',
    authenticated: true,
    input: orderInput,
}, async (c) => {
    const user = await requireUser(c, ownBilling);
    const input = await body(c, orderInput);
    return c.json(await createOrder(user.id, input.key, input.channel, input.locale, input.priceCode));
});
route({
    method: 'post',
    path: '/billing/orders/:id/proofs',
    summary: 'Submit manual Telebirr evidence',
    authenticated: true,
    input: proofInput,
}, async (c) => {
    const user = await requireUser(c, ownBilling);
    const input = await body(c, proofInput);
    return c.json(await submitProof(user.id, valid(id, c.req.param('id')), input.reference, input.fileId));
});
route({
    method: 'post',
    path: '/billing/reconcile/:ref',
    summary: 'Check your direct Telebirr payment',
    authenticated: true,
}, async (c) => {
    const user = await requireUser(c, ownBilling);
    return c.json(await reconcileTelebirr(valid(z.string().regex(/^ES[a-f0-9]{24}$/), c.req.param('ref')), user.id));
});
route({
    method: 'get',
    path: '/admin/billing/settings',
    summary: 'Read prices and review allowances',
    authenticated: true,
}, async (c) => {
    await requireUser(c, 'staff.enter', 'billing.manage_plans');
    return c.json(await productSettings());
});
route({
    method: 'put',
    path: '/admin/billing/allowances',
    summary: 'Configure review allowances',
    input: allowanceInput,
    authenticated: true,
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'billing.manage_plans');
    await saveAllowances(await body(c, allowanceInput), user.id);
    return c.json({ saved: true });
});
route({
    method: 'put',
    path: '/admin/billing/prices',
    summary: 'Configure a regional price',
    input: regionalPriceInput,
    authenticated: true,
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'billing.manage_plans');
    await saveRegionalPrice(await body(c, regionalPriceInput), user.id);
    return c.json({ saved: true });
});
route({
    method: 'get',
    path: '/admin/billing/operations',
    summary: 'Read adjustments and reconciliation',
    authenticated: true,
}, async (c) => {
    await requireUser(c, 'staff.enter', 'payments.refund');
    return c.json(await billingOperations());
});
route({
    method: 'post',
    path: '/admin/billing/adjustments',
    summary: 'Record a full confirmed merchant refund or reversal',
    input: adjustment,
    authenticated: true,
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'payments.refund');
    const input = await body(c, adjustment);
    await recordAdjustment(input.orderId, user.id, input.kind, input.reference, input.note);
    return c.json({ recorded: true });
});
route({
    method: 'post',
    path: '/admin/billing/reconciliation/:id',
    summary: 'Resolve a payment reconciliation case',
    input: reconciliation,
    authenticated: true,
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'payments.refund');
    const input = await body(c, reconciliation);
    await resolveReconciliation(valid(z.uuid(), c.req.param('id')), user.id, input.resolution);
    return c.json({ resolved: true });
});
