import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { pageQuery, pageResponse } from '../../routes/pagination.ts';
import { listSaved } from '../catalog/repository.ts';
import { cycleId,locale } from '../catalog/schemas.ts';
import { appInput,savedInput,taskInput } from './schemas.ts';
import { listApplications,scholarshipActivity,setSaved,setTask,startApplication,updateApplication } from './service.ts';
export const applicationsRoutes = new Hono();
const route = registerRoute(applicationsRoutes);
const localizedPage = pageQuery.extend({ locale });
const applicationPage = localizedPage.extend({ application: z.uuid().optional() });
route({ method:'get', path:'/scholarships/:id/activity', summary:'Read your saved and application state for one scholarship', authenticated:true }, async c => {
    const user = await requireUser(c, 'applications.manage_own');
    return c.json(await scholarshipActivity(user.id, valid(cycleId, c.req.param('id'))));
});
route({
    method: 'get', path: '/saved', summary: 'List your saved scholarships', authenticated: true, query: localizedPage, response:pageResponse
}, async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    const query = valid(localizedPage, c.req.query());
    return c.json(await listSaved(user.id, query.locale, query));
});
route({
    method: 'put', path: '/saved/:id', summary: 'Save or remove a scholarship', input: savedInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    const { saved } = await body(c, savedInput);
    await setSaved(user.id, valid(cycleId, c.req.param('id')), saved);
    return c.json({ saved });
});
route({
    method: 'get', path: '/applications', summary: 'List your applications and tasks', authenticated: true, query: applicationPage, response:pageResponse
}, async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    const query = valid(applicationPage, c.req.query());
    return c.json(await listApplications(user.id, query.locale, query, query.application));
});
route({
    method: 'post', path: '/applications', summary: 'Start an application checklist', input: appInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    const input = await body(c, appInput);
    return c.json({ id: await startApplication(user.id, input.cycleId, input.locale) });
});
route({
    method: 'patch', path: '/applications/:id/tasks/:taskId', summary: 'Update a checklist task', input: taskInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    const { complete } = await body(c, taskInput);
    await setTask(user.id, valid(cycleId, c.req.param('id')), valid(cycleId, c.req.param('taskId')), complete);
    return c.json({ complete });
});
route({
    method: 'patch', path: '/applications/:id', summary: 'Update your application notes and status',
    input: z.object({ notes: z.string().max(5000), status: z.enum(['planning', 'in_progress', 'submitted', 'accepted', 'declined', 'withdrawn']) }), authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'applications.manage_own');
    const input = await body(c, z.object({ notes: z.string().max(5000), status: z.enum(['planning', 'in_progress', 'submitted', 'accepted', 'declined', 'withdrawn']) }));
    await updateApplication(user.id, valid(cycleId, c.req.param('id')), input.notes, input.status);
    return c.json({ saved: true });
});
