import { createSlug } from '../../db/identifiers.ts';
import { createListingInput } from './schemas.ts';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { pageResponse } from '../../routes/pagination.ts';
import { registerRoute } from '../../routes/register.ts';
import { listCatalog } from './admin-repository.ts';
import { getPublished,listPublished,publicIndex } from './repository.ts';
import { cycleId,deadlineInput,filters,listingInput,locale,publishInput } from './schemas.ts';
import { archiveCycle,deleteCycle,listEditorial,publishDraft,restoreCycle,saveDraft,updatePublishedDeadline } from './service.ts';
export const catalogRoutes = new Hono();
const route = registerRoute(catalogRoutes);
route({
    method: 'get', path: '/admin/scholarships/list', summary: 'Search editorial scholarships', query: listQuery, authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    return c.json(await listCatalog(valid(listQuery, c.req.query())));
});
route({
    method: 'get', path: '/admin/scholarships/:id', summary: 'Read an editorial scholarship', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    const item = (await listEditorial(valid(cycleId, c.req.param('id'))))[0];
    if (!item)
        throw new HTTPException(404, { message: 'Scholarship not found.' });
    return c.json(item);
});
route({
    method: 'delete', path: '/admin/scholarships/:id', summary: 'Delete an unused scholarship draft', authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    await deleteCycle(valid(cycleId, c.req.param('id')), actor.id);
    return c.json({ deleted: true });
});
route({
    method: 'post', path: '/admin/scholarships/:id/restore', summary: 'Restore an archived scholarship as a draft', authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'catalog.publish');
    await restoreCycle(valid(cycleId, c.req.param('id')), actor.id);
    return c.json({ restored: true });
});
route({
    method: 'get', path: '/scholarships', summary: 'List published scholarships', query: filters, response:pageResponse
}, async (c) => c.json(await listPublished(valid(filters, c.req.query()))));
route({
    method: 'get', path: '/public-index', summary: 'List published scholarship identifiers for the website sitemap', query: z.object({ after: z.uuid().optional() })
}, async (c) => {
    c.header('Cache-Control', 'public, max-age=0, s-maxage=300');
    return c.json(await publicIndex(valid(z.object({ after: z.uuid().optional() }), c.req.query()).after));
});
route({
    method: 'get', path: '/scholarships/:id', summary: 'Read a published scholarship', query: z.object({ locale })
}, async (c) => {
    const item = await getPublished(valid(cycleId, c.req.param('id')), valid(locale, c.req.query('locale')));
    if (!item)
        throw new HTTPException(404, { message: 'Scholarship not found.' });
    return c.json(item);
});
route({
    method: 'post', path: '/admin/scholarships/:id/archive', summary: 'Archive a scholarship', authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.publish');
    await archiveCycle(valid(cycleId, c.req.param('id')), user.id);
    return c.json({ archived: true });
});
route({
    method: 'get', path: '/admin/scholarships', summary: 'List editorial scholarship cycles', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    return c.json(await listEditorial());
});
route({
    method: 'post', path: '/admin/scholarships', summary: 'Create a scholarship draft', input: createListingInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    const input=await body(c,createListingInput);
    return c.json({ id: await saveDraft({...input,slug:createSlug(input.en.title)}, user.id) });
});
route({
    method: 'put', path: '/admin/scholarships/:id', summary: 'Edit a scholarship draft', input: listingInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    return c.json({ id: await saveDraft(await body(c, listingInput), user.id, valid(cycleId, c.req.param('id'))) });
});
route({
    method: 'post', path: '/admin/scholarships/:id/publish', summary: 'Publish a verified draft', input: publishInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.publish');
    await body(c, publishInput);
    await publishDraft(valid(cycleId, c.req.param('id')), user.id);
    return c.json({ published: true });
});
route({
    method: 'put', path: '/admin/scholarships/:id/deadline', summary: 'Publish a verified deadline change', input: deadlineInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.publish');
    const input = await body(c, deadlineInput);
    await updatePublishedDeadline(valid(cycleId, c.req.param('id')), user.id, input.date, input.url);
    return c.json({ updated: true });
});
