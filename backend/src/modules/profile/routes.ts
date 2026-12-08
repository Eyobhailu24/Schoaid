import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { getPublished } from '../catalog/repository.ts';
import { locale } from '../catalog/schemas.ts';
import { id,profileInput,studyInput,preferencesInput } from './schemas.ts';
import { matchListing,readProfile,saveProfile,saveStudyProfile,savePreferences } from './service.ts';
export const profileRoutes = new Hono();
const route = registerRoute(profileRoutes);
route({method:'patch',path:'/profile/study',summary:'Update your study details without changing preferences',input:studyInput,authenticated:true},async c=>{
    const user=await requireUser(c,'profile.manage_own');await saveStudyProfile(user.id,await body(c,studyInput));return c.json({saved:true});
});
route({method:'patch',path:'/profile/preferences',summary:'Update your language, time zone and reminders',input:preferencesInput,authenticated:true},async c=>{
    const user=await requireUser(c,'profile.manage_own');await savePreferences(user.id,await body(c,preferencesInput));return c.json({saved:true});
});
route({
    method: 'get', path: '/profile', summary: 'Read or update your study profile', authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'profile.manage_own');
    return c.json(await readProfile(user.id));
});
route({
    method: 'put', path: '/profile', summary: 'Read or update your study profile', authenticated: true, input: profileInput
}, async (c) => {
    const user = await requireUser(c, 'profile.manage_own');
    const data = await body(c, profileInput);
    await saveProfile(user.id, data);
    return c.json({ saved: true });
});
route({
    method: 'get', path: '/scholarships/:id/match', summary: 'Compare sourced requirements with your profile', authenticated: true, query: z.object({ locale })
}, async (c) => {
    const user = await requireUser(c, 'profile.manage_own');
    const item = await getPublished(valid(id, c.req.param('id')), valid(locale, c.req.query('locale')));
    if (!item)
        return c.json({ error: 'Scholarship not found.' }, 404);
    return c.json(await matchListing(user.id, item));
});
