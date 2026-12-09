import { createSlug } from '../../db/identifiers.ts';
import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { pageQuery, pageResponse } from '../../routes/pagination.ts';
import { auth } from '../auth/service.ts';
import { locale } from '../catalog/schemas.ts';
import { publishGuideInput,slug,staff } from './schemas.ts';
import { listGuides,publishGuide,readGuide } from './service.ts';
export const guidesRoutes = new Hono();
const route = registerRoute(guidesRoutes);
const guidesPage = pageQuery.extend({ locale });
route({
    method: 'get', path: '/guides', summary: 'List guides', authenticated: false, query: guidesPage, response:pageResponse
}, async (c) => { const query = valid(guidesPage, c.req.query()); return c.json(await listGuides(query.locale, query)); });
route({
    method: 'get', path: '/guides/:slug', summary: 'Read a guide with access checks', authenticated: false, query: z.object({ locale })
}, async (c) => {
    c.header('Cache-Control', 'private, no-store');
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    return c.json(await readGuide(valid(slug, c.req.param('slug')), valid(locale, c.req.query('locale')), session?.user.id));
});
route({
    method: 'post', path: '/admin/guides', summary: 'Publish a guide revision', authenticated: true, input: publishGuideInput
}, async (c) => {
    const user = await requireUser(c, staff, 'catalog.publish');
    const input = await body(c, publishGuideInput);
    const slug=input.slug??createSlug(input.title);
    return c.json({ revision: await publishGuide({...input,slug}, user.id),slug,locale:input.locale });
});
