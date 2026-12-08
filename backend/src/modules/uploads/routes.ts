import { Hono } from 'hono';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { requireFeature } from '../billing/access.ts';
import { id,ownBilling,uploadInput } from './schemas.ts';
import { beginUpload,finalizeUpload } from './service.ts';
export const uploadsRoutes = new Hono();
const route = registerRoute(uploadsRoutes);
route({
    method: 'post', path: '/uploads', summary: 'Reserve a private upload', authenticated: true, input: uploadInput
}, async (c) => {
    const user = await requireUser(c);
    const input = await body(c, uploadInput);
    if (input.purpose === 'premium_review')
        await requireFeature(user.id, 'document_reviews');
    else
        await requireUser(c, ownBilling);
    return c.json(await beginUpload(user.id, input.purpose, input.mime, input.size));
});
route({
    method: 'post', path: '/uploads/:id/finalize', summary: 'Scan and seal a private upload', authenticated: true
}, async (c) => {
    const user = await requireUser(c);
    return c.json(await finalizeUpload(valid(id, c.req.param('id')), user.id));
});
