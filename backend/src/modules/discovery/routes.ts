import { Hono } from 'hono';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { discoveryList } from './admin-repository.ts';
import { candidateInput,id,sourceInput,staff } from './schemas.ts';
import { decideCandidate,deleteDiscovery,discoveryDashboard,discoveryItem,saveDiscoverySource } from './service.ts';
export const discoveryRoutes = new Hono();
const route = registerRoute(discoveryRoutes);
for (const kind of ['sources', 'candidates', 'runs'] as const) {
    route({
        method: 'get', path: `/admin/discovery/${kind}/list`, summary: `Search discovery ${kind}`, query: listQuery, authenticated: true
    }, async (c) => {
        await requireUser(c, staff, 'catalog.read_drafts');
        return c.json(await discoveryList(kind, valid(listQuery, c.req.query())));
    });
    route({
        method: 'get', path: `/admin/discovery/${kind}/:id`, summary: `Read discovery ${kind}`, authenticated: true
    }, async (c) => {
        await requireUser(c, staff, 'catalog.read_drafts');
        return c.json(await discoveryItem(kind, valid(id, c.req.param('id'))));
    });
    if (kind !== 'runs')
        route({
            method: 'delete', path: `/admin/discovery/${kind}/:id`, summary: `Delete an unused discovery ${kind}`, authenticated: true
        }, async (c) => {
            const actor = await requireUser(c, staff, 'catalog.publish');
            await deleteDiscovery(kind, valid(id, c.req.param('id')), actor.id);
            return c.json({ deleted: true });
        });
}
route({
    method: 'put', path: '/admin/discovery/sources/:id', summary: 'Edit a discovery source', input: sourceInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, staff, 'catalog.publish');
    const input = await body(c, sourceInput);
    return c.json(await saveDiscoverySource(input.label, input.url, input.enabled, actor.id, valid(id, c.req.param('id'))));
});
route({
    method: 'get', path: '/admin/discovery', summary: 'Read discovery sources, candidates and recent runs', authenticated: true
}, async (c) => {
    await requireUser(c, staff, 'catalog.read_drafts');
    return c.json(await discoveryDashboard());
});
route({
    method: 'put', path: '/admin/discovery/sources', summary: 'Enable or update a discovery source', authenticated: true, input: sourceInput
}, async (c) => {
    const actor = await requireUser(c, staff, 'catalog.publish');
    const input = await body(c, sourceInput);
    return c.json(await saveDiscoverySource(input.label, input.url, input.enabled, actor.id));
});
route({
    method: 'post', path: '/admin/discovery/:id/decision', summary: 'Create a draft or dismiss a discovery candidate', authenticated: true, input: candidateInput
}, async (c) => {
    const user = await requireUser(c, staff, 'catalog.edit_drafts');
    const input = await body(c, candidateInput);
    return c.json(await decideCandidate(valid(id, c.req.param('id')), user.id, input.draft));
});
