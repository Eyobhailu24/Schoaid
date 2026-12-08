import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { getCapabilities } from '../access/service.ts';
import { decideProof,paymentProofFile,paymentQueue } from '../billing/service.ts';
import { privateDownload } from '../uploads/service.ts';
import { listPayments,readPayment } from './repository.ts';
import { decisionInput,id,staff } from './schemas.ts';
export const paymentsRoutes = new Hono();
const route = registerRoute(paymentsRoutes);
const paymentListQuery = listQuery.extend({ queue: z.enum(['review', 'waiting', 'resolved']).default('review') });
route({
    method: 'get', path: '/admin/payments/list', summary: 'Search payment claims', query: paymentListQuery, authenticated: true
}, async (c) => {
    const user = await requireUser(c, staff, 'payments.queue.read'), query = valid(paymentListQuery, c.req.query());
    return c.json(await listPayments(query, query.queue, (await getCapabilities(user.id)).paymentEvidence));
});
route({
    method: 'get', path: '/admin/payments/:id', summary: 'Read a payment claim', authenticated: true
}, async (c) => {
    const user = await requireUser(c, staff, 'payments.queue.read');
    return c.json(await readPayment(valid(id, c.req.param('id')), (await getCapabilities(user.id)).paymentEvidence));
});
route({
    method: 'get', path: '/admin/payments', summary: 'List payment claims', authenticated: true
}, async (c) => {
    const user = await requireUser(c, staff, 'payments.queue.read');
    return c.json(await paymentQueue((await getCapabilities(user.id)).paymentEvidence));
});
route({
    method: 'get', path: '/admin/payments/:id/receipt', summary: 'Download payment evidence', authenticated: true
}, async (c) => {
    await requireUser(c, staff, 'payments.proof.read');
    return c.json({ url: await privateDownload(await paymentProofFile(valid(id, c.req.param('id')))) });
});
route({
    method: 'post', path: '/admin/payments/:id/decision', summary: 'Record a payment claim decision', authenticated: true, input: decisionInput
}, async (c) => {
    const user = await requireUser(c, staff, 'payments.queue.read', 'payments.proof.read', 'payments.proof.decide');
    const value = await body(c, decisionInput);
    await decideProof(valid(id, c.req.param('id')), user.id, value.decision, value.note, value.evidence);
    return c.json({ decided: true });
});
