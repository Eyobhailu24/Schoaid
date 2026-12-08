import { Hono } from 'hono';
import { createSlug } from '../../db/identifiers.ts';
import { createContentDraft } from './schemas.ts';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { contentHistory,listContent } from './repository.ts';
import { archiveInput,contentDraft,contentQuery } from './schemas.ts';
import { archiveContent,contentCatalog,deleteContent,readContent,saveContentDraft } from './service.ts';
export const contentRoutes = new Hono();
const route = registerRoute(contentRoutes);
route({method:'post',path:'/admin/content/drafts',summary:'Create a content draft with an automatically generated URL name',input:createContentDraft,authenticated:true},async c=>{
    const user=await requireUser(c,'staff.enter','catalog.edit_drafts'),input=await body(c,createContentDraft),slug=createSlug(input.content.title);
    const data=input.kind==='guide'?{kind:'guide' as const,content:{...input.content,slug}}:{kind:'help' as const,content:{...input.content,slug}};
    await saveContentDraft(data,user.id);return c.json({slug,locale:input.content.locale});
});
const historyQuery = listQuery.extend(archiveInput.shape);
route({
    method: 'get', path: '/admin/content/history', summary: 'Search content revision history', query: historyQuery, authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    const q = valid(historyQuery, c.req.query());
    return c.json(await contentHistory(q.kind, q.slug, q.locale, q));
});
for (const kind of ['guide', 'help'] as const) {
    route({
        method: 'get', path: `/admin/content/${kind}/list`, summary: `Search ${kind} content`, query: listQuery, authenticated: true
    }, async (c) => {
        await requireUser(c, 'staff.enter', 'catalog.read_drafts');
        return c.json(await listContent(kind, valid(listQuery, c.req.query())));
    });
}
route({
    method: 'delete', path: '/admin/content/item', summary: 'Delete unreferenced archived content or drafts', query: archiveInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.publish');
    const q = valid(archiveInput, c.req.query());
    await deleteContent(q.kind, q.slug, q.locale, user.id);
    return c.json({ deleted: true });
});
route({
    method: 'get', path: '/admin/content', summary: 'List content drafts and revision history', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    return c.json(await contentCatalog());
});
route({
    method: 'get', path: '/admin/content/item', summary: 'Read a draft or a published content revision', query: contentQuery, authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'catalog.read_drafts');
    const q = valid(contentQuery, c.req.query());
    return c.json(await readContent(q.kind, q.slug, q.locale, q.revision));
});
route({
    method: 'put', path: '/admin/content/draft', summary: 'Save a guide or help draft', input: contentDraft, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.edit_drafts');
    await saveContentDraft(await body(c, contentDraft), user.id);
    return c.json({ saved: true });
});
route({
    method: 'post', path: '/admin/content/archive', summary: 'Archive a guide or help article', input: archiveInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'catalog.publish');
    const input = await body(c, archiveInput);
    await archiveContent(input.kind, input.slug, input.locale, user.id);
    return c.json({ archived: true });
});
