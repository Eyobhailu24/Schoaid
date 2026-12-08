import { Hono } from 'hono';
import { z } from 'zod';
import { requireUser } from '../../middleware/session.ts';
import { valid } from '../../routes/input.ts';
import { registerRoute } from '../../routes/register.ts';
import { auth } from '../auth/service.ts';
import { accountSettings,accountSessions,revokeAccountSession } from './service.ts';

export const accountRoutes=new Hono();
const route=registerRoute(accountRoutes);
route({method:'get',path:'/account/settings',summary:'Read your account details and available sign-in settings',authenticated:true},async c=>{
  const user=await requireUser(c);return c.json(await accountSettings(user.id,c.req.raw.headers));
});
route({method:'get',path:'/account/sessions',summary:'List your active sessions without session credentials',authenticated:true},async c=>{
  await requireUser(c);return c.json(await accountSessions(c.req.raw.headers));
});
route({method:'delete',path:'/account/sessions/:sessionId',summary:'Revoke another session belonging to your account',authenticated:true},async c=>{
  await requireUser(c);await revokeAccountSession(valid(z.string().min(1).max(128),c.req.param('sessionId')),c.req.raw.headers);return c.json({revoked:true});
});
route({method:'post',path:'/account/sessions/revoke-others',summary:'Revoke your other sessions',authenticated:true},async c=>{
  await requireUser(c);await auth.api.revokeOtherSessions({headers:c.req.raw.headers});return c.json({revoked:true});
});
