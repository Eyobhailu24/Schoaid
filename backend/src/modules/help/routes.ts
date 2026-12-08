import { createSlug } from '../../db/identifiers.ts';
import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { locale } from '../catalog/schemas.ts';
import { chatInput,publishHelpInput,staff } from './schemas.ts';
import { answerHelp,helpArticles,publishHelp } from './service.ts';
export const helpRoutes = new Hono();
const route = registerRoute(helpRoutes);
route({
    method: 'get', path: '/help/articles', summary: 'List published help articles', authenticated: false, query: z.object({ locale })
}, async (c) => c.json(await helpArticles(valid(locale, c.req.query('locale')))));
route({
    method: 'post', path: '/help/chat', summary: 'Answer a platform help question', authenticated: false, input: chatInput
}, async (c) => {
    const { question, locale: language } = await body(c, chatInput);
    let visitor = 'unknown';
    try {
        visitor = getConnInfo(c).remote.address || visitor;
    }
    catch { /* In-memory test transport */ }
    if (process.env.TRUST_PROXY === 'true')
        visitor = c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() || visitor;
    c.header('Cache-Control', 'no-store');
    return c.json(await answerHelp(question, language, visitor));
});
route({
    method: 'post', path: '/admin/help', summary: 'Publish a help article revision', authenticated: true, input: publishHelpInput
}, async (c) => {
    const user = await requireUser(c, staff, 'catalog.publish');
    const input=await body(c,publishHelpInput),slug=input.slug??createSlug(input.title);
    await publishHelp({...input,slug}, user.id);
    return c.json({ published: true,slug,locale:input.locale });
});
