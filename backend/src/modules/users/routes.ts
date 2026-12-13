import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { db } from '../../db/client.ts';
import { requireUser } from '../../middleware/session.ts';
import { body,valid } from '../../routes/input.ts';
import { listQuery } from '../../routes/list.ts';
import { registerRoute } from '../../routes/register.ts';
import { accountAccess,getCapabilities } from '../access/service.ts';
import { closure,createUserInput,lookupInput,updateUserInput,userActionInput,userId } from './schemas.ts';
import { createUser,listUsers,readUser,updateUser,userAction } from './service.ts';
export const usersRoutes = new Hono();
const route = registerRoute(usersRoutes);
route({
    method: 'get', path: '/admin/users', summary: 'Search and sort users', query: listQuery, authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'users.support_read');
    return c.json(await listUsers(valid(listQuery, c.req.query())));
});
route({
    method: 'post', path: '/admin/users', summary: 'Create an account', input: createUserInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'users.manage');
    return c.json(await createUser(await body(c, createUserInput), actor.id));
});
route({
    method: 'get', path: '/admin/users/:userId', summary: 'Read an account and its access', authenticated: true
}, async (c) => {
    await requireUser(c, 'staff.enter', 'users.support_read');
    return c.json(await readUser(valid(userId, c.req.param('userId'))));
});
route({
    method: 'patch', path: '/admin/users/:userId', summary: 'Update an account', input: updateUserInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'users.manage');
    await updateUser(valid(userId, c.req.param('userId')), await body(c, updateUserInput), actor.id);
    return c.json({ saved: true });
});
route({
    method: 'post', path: '/admin/users/:userId/actions', summary: 'Suspend, reactivate, close an account or revoke sessions', input: userActionInput, authenticated: true
}, async (c) => {
    const actor = await requireUser(c, 'staff.enter', 'users.manage');
    const input = await body(c, userActionInput);
    await userAction(valid(userId, c.req.param('userId')), input.action, actor.id);
    return c.json({ saved: true });
});
route({
    method: 'get', path: '/me', summary: 'Read your account and permissions', authenticated: true
}, async (c) => {
    const user = await requireUser(c);
    return c.json({
        id: user.id, name: user.name, email: user.email, image: user.image ?? null, ...await getCapabilities(user.id)
    });
});
route({
    method: 'get', path: '/admin/accounts', summary: 'Look up an account for support', query: lookupInput, authenticated: true
}, async (c) => {
    const user = await requireUser(c, 'staff.enter', 'users.support_read');
    const { email } = valid(lookupInput, c.req.query());
    return c.json(await accountAccess(email.toLowerCase(), (await getCapabilities(user.id)).roles));
});
route({
    method: 'get', path: '/account/closure', summary: 'Read your account closure request', authenticated: true
}, async (c) => {
    const user = await requireUser(c);
    return c.json((await db.execute(sql `SELECT requested_at AS "requestedAt",completed_at AS "completedAt" FROM app.account_closure_requests WHERE user_id=${user.id}`)).rows[0] ?? null);
});
route({
    method: 'post', path: '/account/closure', summary: 'Schedule closure of your verified account in 30 days', input: closure, authenticated: true
}, async (c) => {
    const user = await requireUser(c);
    await body(c, closure);
    if (!user.emailVerified)
        return c.json({ error: 'Verify your email first.' }, 403);
    const recurring = await db.execute(sql `SELECT 1 FROM public.subscription WHERE "referenceId"=${user.id} AND status IN('active','trialing','past_due')`);
    if (recurring.rows.length)
        return c.json({ error: 'End your card subscription before scheduling account closure.' }, 409);
    if ((await db.execute(sql`SELECT 1 FROM app.store_subscriptions WHERE user_id=${user.id} AND auto_renew AND ends_at>now() LIMIT 1`)).rows.length)
        return c.json({error:'Turn off store subscription renewal before scheduling account closure.'},409);
    const admin = await db.execute(sql `SELECT 1 FROM app.user_roles WHERE user_id=${user.id} AND role_code='admin'`);
    if (admin.rows.length)
        return c.json({ error: 'Remove your Admin role before scheduling account closure.' }, 409);
    await db.execute(sql `INSERT INTO app.account_closure_requests(user_id) VALUES(${user.id}) ON CONFLICT DO NOTHING`);
    return c.json({ scheduled: true });
});
route({
    method: 'post', path: '/account/closure/cancel', summary: 'Cancel a pending account closure', authenticated: true
}, async (c) => {
    const user = await requireUser(c);
    await db.execute(sql `DELETE FROM app.account_closure_requests WHERE user_id=${user.id} AND completed_at IS NULL`);
    return c.json({ cancelled: true });
});
