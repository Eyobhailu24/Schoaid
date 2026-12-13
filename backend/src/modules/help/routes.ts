import { createSlug } from '../../db/identifiers.ts';
import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { pageQuery, pageResponse } from '../../routes/pagination.ts';
import { locale } from '../catalog/schemas.ts';
import { chatInput,publishHelpInput,staff } from './schemas.ts';
import { answerHelp,helpArticles,publishHelp } from './service.ts';
import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
export const helpRoutes = new Hono();
const route = registerRoute(helpRoutes);
const articlesPage = pageQuery.extend({ locale, article:z.string().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional() });
route({
    method: 'get', path: '/help/articles', summary: 'List published help articles', authenticated: false, query: articlesPage, response:pageResponse
}, async (c) => { const query = valid(articlesPage,c.req.query()); return c.json(await helpArticles(query.locale,query,query.article)); });
route({
    method: 'post', path: '/help/chat', summary: 'Answer a platform help question', authenticated: false, input: chatInput
}, async (c) => {
    const { question, locale: language,context } = await body(c, chatInput);
    let visitor = 'unknown';
    try {
        visitor = getConnInfo(c).remote.address || visitor;
    }
    catch { /* In-memory test transport */ }
    if (process.env.TRUST_PROXY === 'true')
        visitor = c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() || visitor;
    c.header('Cache-Control', 'no-store');
    let viewer:'guest'|'student'|'staff'='guest',userId:string|undefined;
    if(c.req.header('cookie')){
      try{const user=await requireUser(c);userId=user.id;const [row]=(await db.execute<{staff:boolean}>(sql`SELECT app.has_permission(${user.id},'staff.enter') AS staff`)).rows;viewer=row.staff?'staff':'student';}
      catch(error){if(!(error instanceof Error&&'status' in error&&[401,403].includes(Number(error.status))))throw error;}
    }
    return c.json(await answerHelp(question, language, visitor,{context,viewer,userId}));
});
route({
    method: 'post', path: '/admin/help', summary: 'Publish a help article revision', authenticated: true, input: publishHelpInput
}, async (c) => {
    const user = await requireUser(c, staff, 'catalog.publish');
    const input=await body(c,publishHelpInput),slug=input.slug??createSlug(input.title);
    await publishHelp({...input,slug}, user.id);
    return c.json({ published: true,slug,locale:input.locale });
});
