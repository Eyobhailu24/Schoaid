import { Hono } from 'hono';
import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { requireUser } from '../middleware/session.ts';
import { filters, listingInput, locale, cycleId } from '../modules/catalog/schemas.ts';
import { getPublished, listPublished, listSaved, publicIndex } from '../modules/catalog/repository.ts';
import { listEditorial, publishDraft, saveDraft, updatePublishedDeadline, archiveCycle } from '../modules/catalog/service.ts';
import { listApplications, setSaved, setTask, startApplication, updateApplication } from '../modules/applications/service.ts';
import { accessCatalog, accountAccess, assignRole, getCapabilities, saveRole, saveTemplate } from '../modules/access/service.ts';

import { endpoints,openApi,type Description } from './openapi.ts';
import { integrationReadiness, providerCallbacks } from '../config/integrations.ts';

export const v1 = new Hono();

function route(info: Description, handler: (c: Context) => Promise<Response>) {
  endpoints.push(info);
  v1.on(info.method.toUpperCase(), info.path, handler);
}

function valid<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new HTTPException(400, { message: result.error.issues[0]?.message ?? 'Check the submitted values.' });
  return result.data;
}

async function body<T extends z.ZodType>(c: Context, schema: T) {
  return valid(schema, await c.req.json().catch(() => null));
}

const savedInput = z.object({ saved: z.boolean() });
const appInput = z.object({ cycleId,locale });
const taskInput = z.object({ complete: z.boolean() });
const publishInput = z.object({ verified: z.literal(true) });
const deadlineInput = z.object({ date:z.iso.date(),url:z.url({protocol:/^https$/}).max(700),verified:z.literal(true) });
const roleCode = z.string().min(2).max(40).regex(/^[a-z][a-z0-9_]*$/);
const roleInput = z.object({
  code: roleCode, name: z.string().trim().min(2).max(80), permissions: z.array(z.string().max(100)).max(40),
});
const templateInput=roleInput.extend({description:z.string().trim().max(320).default('')});
const lookupInput=z.object({email:z.email().max(254)});
const assignmentInput = z.object({ email: z.email().max(254), role: roleCode, assign: z.boolean() });

route({ method: 'get', path: '/scholarships', summary: 'List published scholarships', query:filters }, async (c) =>
  c.json(await listPublished(valid(filters, c.req.query()))));
route({ method: 'get', path: '/public-index', summary: 'List published scholarship identifiers for the website sitemap', query: z.object({ after: z.uuid().optional() }) }, async c => {
  c.header('Cache-Control', 'public, max-age=0, s-maxage=300');
  return c.json(await publicIndex(valid(z.object({ after: z.uuid().optional() }), c.req.query()).after));
});
route({ method: 'get', path: '/scholarships/:id', summary: 'Read a published scholarship', query:z.object({locale}) }, async (c) => {
  const item = await getPublished(valid(cycleId, c.req.param('id')), valid(locale, c.req.query('locale')));
  if (!item) throw new HTTPException(404, { message: 'Scholarship not found.' });
  return c.json(item);
});
route({ method: 'get', path: '/me', summary: 'Read your account and permissions', authenticated: true }, async (c) => {
  const user = await requireUser(c);
  return c.json({ id: user.id, name: user.name, email: user.email, ...await getCapabilities(user.id) });
});
route({ method: 'get', path: '/admin/integrations', summary: 'Inspect integration configuration without exposing secrets', authenticated: true }, async c => {
  await requireUser(c, 'staff.enter', 'roles.manage');
  return c.json({ integrations: integrationReadiness(), callbacks: providerCallbacks() });
});
route({ method: 'get', path: '/saved', summary: 'List your saved scholarships', authenticated: true }, async (c) => {
  const user = await requireUser(c, 'applications.manage_own');
  return c.json(await listSaved(user.id, valid(locale, c.req.query('locale'))));
});
route({ method: 'put', path: '/saved/:id', summary: 'Save or remove a scholarship', input: savedInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'applications.manage_own');
  const { saved } = await body(c, savedInput);
  await setSaved(user.id, valid(cycleId, c.req.param('id')), saved);
  return c.json({ saved });
});
route({ method: 'get', path: '/applications', summary: 'List your applications and tasks', authenticated: true }, async (c) => {
  const user = await requireUser(c, 'applications.manage_own');
  return c.json(await listApplications(user.id, valid(locale, c.req.query('locale'))));
});
route({ method: 'post', path: '/applications', summary: 'Start an application checklist', input: appInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'applications.manage_own');
  const input = await body(c, appInput);
  return c.json({ id: await startApplication(user.id, input.cycleId,input.locale) });
});
route({ method: 'patch', path: '/applications/:id/tasks/:taskId', summary: 'Update a checklist task', input: taskInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'applications.manage_own');
  const { complete } = await body(c, taskInput);
  await setTask(user.id, valid(cycleId, c.req.param('id')), valid(cycleId, c.req.param('taskId')), complete);
  return c.json({ complete });
});
route({method:'patch',path:'/applications/:id',summary:'Update your application notes and status',
 input:z.object({notes:z.string().max(5000),status:z.enum(['planning','in_progress','submitted','accepted','declined','withdrawn'])}),authenticated:true},async(c)=>{
 const user=await requireUser(c,'applications.manage_own');
 const input=await body(c,z.object({notes:z.string().max(5000),status:z.enum(['planning','in_progress','submitted','accepted','declined','withdrawn'])}));
 await updateApplication(user.id,valid(cycleId,c.req.param('id')),input.notes,input.status);
 return c.json({saved:true});
});
route({method:'post',path:'/admin/scholarships/:id/archive',summary:'Archive a scholarship',authenticated:true},async(c)=>{
 const user=await requireUser(c,'staff.enter','catalog.publish');
 await archiveCycle(valid(cycleId,c.req.param('id')),user.id);return c.json({archived:true});
});
route({ method: 'get', path: '/admin/scholarships', summary: 'List editorial scholarship cycles', authenticated: true }, async (c) => {
  await requireUser(c, 'staff.enter', 'catalog.read_drafts');
  return c.json(await listEditorial());
});
route({ method: 'post', path: '/admin/scholarships', summary: 'Create a scholarship draft', input: listingInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
  return c.json({ id: await saveDraft(await body(c, listingInput), user.id) });
});
route({ method: 'put', path: '/admin/scholarships/:id', summary: 'Edit a scholarship draft', input: listingInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
  return c.json({ id: await saveDraft(await body(c, listingInput), user.id, valid(cycleId, c.req.param('id'))) });
});
route({ method: 'post', path: '/admin/scholarships/:id/publish', summary: 'Publish a verified draft', input: publishInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'staff.enter', 'catalog.publish');
  await body(c, publishInput);
  await publishDraft(valid(cycleId, c.req.param('id')), user.id);
  return c.json({ published: true });
});
route({ method:'put',path:'/admin/scholarships/:id/deadline',summary:'Publish a verified deadline change',input:deadlineInput,authenticated:true },async(c)=>{
  const user=await requireUser(c,'staff.enter','catalog.publish');
  const input=await body(c,deadlineInput);
  await updatePublishedDeadline(valid(cycleId,c.req.param('id')),user.id,input.date,input.url);
  return c.json({ updated:true });
});
route({ method: 'get', path: '/admin/access', summary: 'List roles and permission templates', authenticated: true }, async (c) => {
  await requireUser(c, 'staff.enter', 'roles.manage');
  return c.json(await accessCatalog());
});
route({ method: 'put', path: '/admin/roles', summary: 'Create or update a custom role', input: roleInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'staff.enter', 'roles.manage');
  const input = await body(c, roleInput);
  await saveRole(input.code, input.name, input.permissions, user.id);
  return c.json({ code: input.code });
});
route({method:'put',path:'/admin/templates',summary:'Create or edit a permission template',input:templateInput,authenticated:true},async(c)=>{
  const user=await requireUser(c,'staff.enter','roles.manage');
  const input=await body(c,templateInput);
  await saveTemplate(input.code,input.name,input.description,input.permissions,user.id);
  return c.json({code:input.code});
});
route({method:'get',path:'/admin/accounts',summary:'Look up an account for support',query:lookupInput,authenticated:true},async(c)=>{
  const user=await requireUser(c,'staff.enter','users.support_read');
  const {email}=valid(lookupInput,c.req.query());
  return c.json(await accountAccess(email.toLowerCase(),(await getCapabilities(user.id)).roles));
});
route({ method: 'put', path: '/admin/assignments', summary: 'Assign or revoke a staff role', input: assignmentInput, authenticated: true }, async (c) => {
  const user = await requireUser(c, 'staff.enter', 'roles.assign');
  const input = await body(c, assignmentInput);
  await assignRole(input.email.toLowerCase(), input.role, input.assign, user.id);
  return c.json({ assigned: input.assign });
});

v1.get('/openapi.json',openApi);
