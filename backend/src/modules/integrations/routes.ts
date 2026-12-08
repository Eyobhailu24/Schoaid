import { Hono } from 'hono';
import { integrationReadiness,providerCallbacks } from '../../config/integrations.ts';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { discoverySettings,discoverySettingsInput,saveDiscoverySettings } from '../discovery/settings.ts';
import { listIntegrations } from './service.ts';
export const integrationsRoutes = new Hono();
const route = registerRoute(integrationsRoutes);
route({
    method: 'get', path: '/admin/integrations/discovery/settings', summary: 'Read the discovery schedule', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'automation.read');
    return c.json(await discoverySettings());
});
route({
    method: 'put', path: '/admin/integrations/discovery/settings', summary: 'Update the discovery schedule', input: discoverySettingsInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'automation.read', 'automation.manage');
    await saveDiscoverySettings(await body(c, discoverySettingsInput), actor.id);
    return c.json({ saved: true });
});
route({
    method: 'get', path: '/admin/integrations/list', summary: 'Search configured integrations', query: listQuery, authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'roles.manage');
    return c.json(listIntegrations(valid(listQuery, c.req.query())));
});
route({
    method: 'get', path: '/admin/integrations', summary: 'Inspect integration configuration without exposing secrets', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'roles.manage');
    return c.json({ integrations: integrationReadiness(), callbacks: providerCallbacks() });
});
