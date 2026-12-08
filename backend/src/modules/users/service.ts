import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
import { accountAccess } from '../access/service.ts';
import { closeAccount } from '../account/retention.ts';
import { auth } from '../auth/service.ts';
export async function listUsers(query: ListQuery) {
    return listPage(sql `SELECT u.id,u.name,u.email,u."emailVerified" AS verified,u."createdAt" AS "createdAt",
    COALESCE(c.status,'active') AS status,
    ARRAY(SELECT role_code FROM app.user_roles WHERE user_id=u.id ORDER BY role_code) AS roles
    FROM public."user" u LEFT JOIN app.user_controls c ON c.user_id=u.id`, query, ['name', 'email', 'createdAt', 'status'], ['name', 'email'], 'status');
}
export async function readUser(id: string) {
    const [user] = (await db.execute<{
        email: string;
    }>(sql `SELECT email FROM public."user" WHERE id=${id}`)).rows;
    if (!user)
        throw new HTTPException(404, { message: 'User not found.' });
    const [control, access, roles] = await Promise.all([
        db.execute(sql `SELECT status FROM app.user_controls WHERE user_id=${id}`),
        accountAccess(user.email, true),
        db.execute<{
            role: string;
        }>(sql `SELECT role_code AS role FROM app.user_roles WHERE user_id=${id} ORDER BY role_code`),
    ]);
    return { ...access, status: control.rows[0]?.status ?? 'active', roleCodes: roles.rows.map(r => r.role) };
}
export async function createUser(input: {
    name: string;
    email: string;
    password: string;
}, actor: string) {
    const result = await auth.api.signUpEmail({ body: { ...input, email: input.email.toLowerCase() } });
    await db.transaction(async (tx) => {
        await tx.execute(sql `DELETE FROM public.session WHERE "userId"=${result.user.id}`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'user.created','user',${result.user.id})`);
    });
    return { id: result.user.id };
}
// All operations that can remove an administrator serialize with role revocation.
export async function updateUser(id: string, input: {
    name: string;
    email: string;
}, actor: string) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(21993011)`);
        await protectAdmin(tx, id, actor, false);
        const [before] = (await tx.execute<{
            email: string;
        }>(sql `SELECT email FROM public."user" WHERE id=${id} FOR UPDATE`)).rows;
        if (!before)
            throw new HTTPException(404, { message: 'User not found.' });
        if ((await tx.execute(sql `SELECT 1 FROM app.user_controls WHERE user_id=${id} AND status='deleted'`)).rows.length)
            throw new HTTPException(409, { message: 'A closed account cannot be edited.' });
        const email = input.email.toLowerCase();
        if ((await tx.execute(sql `SELECT 1 FROM public."user" WHERE lower(email)=${email} AND id<>${id}`)).rows.length)
            throw new HTTPException(409, { message: 'This email is already in use.' });
        await tx.execute(sql `UPDATE public."user" SET name=${input.name},email=${email},"emailVerified"=CASE WHEN lower(email)=${email} THEN "emailVerified" ELSE false END,"updatedAt"=now() WHERE id=${id}`);
        if (before.email !== email) {
            await tx.execute(sql `DELETE FROM public.session WHERE "userId"=${id}`);
            await tx.execute(sql `DELETE FROM public.verification WHERE identifier IN (${before.email},${email}) OR identifier LIKE ${'%' + before.email}`);
        }
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'user.updated','user',${id})`);
    });
}
async function protectAdmin(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: string, actor: string, removing: boolean) {
    const target = (await tx.execute(sql `SELECT 1 FROM app.user_roles WHERE user_id=${id} AND role_code='admin'`)).rows.length;
    if (target && !(await tx.execute(sql `SELECT 1 FROM app.user_roles WHERE user_id=${actor} AND role_code='admin'`)).rows.length)
        throw new HTTPException(403, { message: 'Only an Admin can manage another Admin.' });
    if (target && removing && !(await tx.execute(sql `SELECT 1 FROM app.user_roles r LEFT JOIN app.user_controls c ON c.user_id=r.user_id
    WHERE r.role_code='admin' AND r.user_id<>${id} AND COALESCE(c.status,'active')='active' LIMIT 1`)).rows.length)
        throw new HTTPException(409, { message: 'At least one active Admin must remain.' });
}
export async function userAction(id: string, action: 'suspend' | 'reactivate' | 'revoke-sessions' | 'delete', actor: string) {
    if (id === actor && action !== 'revoke-sessions')
        throw new HTTPException(409, { message: 'Use another Admin account to change your own account status.' });
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(21993011)`);
        if (!(await tx.execute(sql `SELECT 1 FROM public."user" WHERE id=${id} FOR UPDATE`)).rows.length)
            throw new HTTPException(404, { message: 'User not found.' });
        await protectAdmin(tx, id, actor, action === 'suspend' || action === 'delete');
        if ((await tx.execute(sql `SELECT 1 FROM app.user_controls WHERE user_id=${id} AND status='deleted'`)).rows.length)
            throw new HTTPException(409, { message: 'This account is already closed.' });
        if (action === 'delete') {
            if ((await tx.execute(sql `SELECT 1 FROM public.subscription WHERE "referenceId"=${id} AND status IN ('active','trialing','past_due')`)).rows.length)
                throw new HTTPException(409, { message: 'End the active subscription before closing this account.' });
            await closeAccount(tx, id);
        }
        if (action !== 'reactivate')
            await tx.execute(sql `DELETE FROM public.session WHERE "userId"=${id}`);
        if (action !== 'revoke-sessions')
            await tx.execute(sql `INSERT INTO app.user_controls(user_id,status) VALUES(${id},${action === 'delete' ? 'deleted' : action === 'suspend' ? 'suspended' : 'active'})
      ON CONFLICT(user_id) DO UPDATE SET status=excluded.status,updated_at=now()`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},${'user.' + action},'user',${id})`);
    });
}
