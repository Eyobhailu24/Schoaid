import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
export async function closeDueAccounts() {
    await db.transaction(async (tx) => {
        const { rows } = await tx.execute<{
            user_id: string;
        }>(sql `SELECT user_id FROM app.account_closure_requests
   WHERE completed_at IS NULL AND requested_at<now()-interval '30 days' ORDER BY requested_at LIMIT 20 FOR UPDATE SKIP LOCKED`);
        for (const { user_id: id } of rows) {
            if ((await tx.execute(sql `SELECT 1 FROM app.user_roles WHERE user_id=${id} AND role_code='admin'`)).rows.length)
                continue;
            if ((await tx.execute(sql `SELECT 1 FROM public.subscription WHERE "referenceId"=${id} AND status IN('active','trialing','past_due')`)).rows.length)
                continue;
            if ((await tx.execute(sql`SELECT 1 FROM app.store_subscriptions WHERE user_id=${id} AND auto_renew AND ends_at>now() LIMIT 1`)).rows.length)
                continue;
            await closeAccount(tx, id);
        }
    });
}
export async function closeAccount(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: string) {
    await tx.execute(sql `INSERT INTO app.user_controls(user_id,status) VALUES(${id},'deleted') ON CONFLICT(user_id) DO UPDATE SET status='deleted',updated_at=now()`);
    await tx.execute(sql `DELETE FROM public.session WHERE "userId"=${id}`);
    await tx.execute(sql `DELETE FROM public.account WHERE "userId"=${id}`);
    await tx.execute(sql `DELETE FROM app.user_roles WHERE user_id=${id}`);
    await tx.execute(sql `DELETE FROM app.saved_scholarships WHERE user_id=${id}`);
    await tx.execute(sql `DELETE FROM app.notification_preferences WHERE user_id=${id}`);
    await tx.execute(sql `UPDATE app.files SET expires_at=now() WHERE uploaded_by=${id}`);
    await tx.execute(sql `UPDATE app.review_requests SET notes='' WHERE user_id=${id}`);
    await tx.execute(sql `DELETE FROM app.review_feedback WHERE request_id IN(SELECT id FROM app.review_requests WHERE user_id=${id})`);
    await tx.execute(sql `DELETE FROM app.applications WHERE user_id=${id}`);
    await tx.execute(sql `DELETE FROM app.student_profiles WHERE user_id=${id}`);
    await tx.execute(sql `UPDATE public."user" SET name='Former student',email=${id + '@closed.invalid'},image=NULL,"emailVerified"=false WHERE id=${id}`);
    await tx.execute(sql `INSERT INTO app.account_closure_requests(user_id,completed_at) VALUES(${id},now()) ON CONFLICT(user_id) DO UPDATE SET completed_at=now()`);
}
