import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
const source = sql `SELECT r.id,r.kind,r.notes,r.status,r.created_at AS "createdAt",r.assigned_to AS "assignedTo",(SELECT name FROM public."user" WHERE id=r.assigned_to) AS "assignedName",f.body AS feedback,u.name AS student,
 (SELECT file_id FROM app.review_request_files WHERE request_id=r.id LIMIT 1) AS "fileId"
 FROM app.review_requests r JOIN public."user" u ON u.id=r.user_id LEFT JOIN app.review_feedback f ON f.request_id=r.id`;
export function listReviews(query: ListQuery) { return listPage(source, query, ['student', 'kind', 'status', 'createdAt'], ['student', 'kind', 'notes'], 'status'); }
export function listReviewers(query: ListQuery) { return listPage(sql `SELECT u.id,u.name,u.email FROM public."user" u LEFT JOIN app.user_controls c ON c.user_id=u.id WHERE COALESCE(c.status,'active')='active' AND app.has_permission(u.id,'staff.enter') AND app.has_permission(u.id,'reviews.respond')`, query, ['name', 'email'], ['name', 'email']); }
export async function readReview(id: string) { const [item] = (await db.execute(sql `SELECT * FROM (${source}) records WHERE id=${id}`)).rows; if (!item)
    throw new HTTPException(404, { message: 'Review not found.' }); return item; }
export async function manageReview(id: string, input: {
    assignedTo: string | null;
    status: 'submitted' | 'in_review' | 'completed';
    feedback: string | null;
}, actor: string) {
    await db.transaction(async (tx) => {
        const [request] = (await tx.execute<{
            user_id: string;
        }>(sql `SELECT user_id FROM app.review_requests WHERE id=${id} FOR UPDATE`)).rows;
        if (!request)
            throw new HTTPException(404, { message: 'Review not found.' });
        if (request.user_id === actor || input.assignedTo === request.user_id)
            throw new HTTPException(403, { message: 'Another reviewer must handle this request.' });
        if (input.assignedTo && !(await tx.execute(sql `SELECT 1 FROM public."user" u LEFT JOIN app.user_controls c ON c.user_id=u.id WHERE u.id=${input.assignedTo} AND COALESCE(c.status,'active')='active' AND app.has_permission(u.id,'reviews.respond') AND app.has_permission(u.id,'staff.enter')`)).rows.length)
            throw new HTTPException(400, { message: 'Choose an active reviewer with permission to respond.' });
        if (input.status === 'completed' && (!input.feedback || !input.assignedTo))
            throw new HTTPException(400, { message: 'Completed reviews require an assigned reviewer and feedback.' });
        if (input.status === 'in_review' && !input.assignedTo)
            throw new HTTPException(400, { message: 'Assign a reviewer first.' });
        await tx.execute(sql `UPDATE app.review_requests SET assigned_to=${input.assignedTo},status=${input.status} WHERE id=${id}`);
        if (input.feedback)
            await tx.execute(sql `INSERT INTO app.review_feedback(request_id,reviewer_id,body) VALUES(${id},${input.assignedTo ?? actor},${input.feedback}) ON CONFLICT(request_id) DO UPDATE SET reviewer_id=excluded.reviewer_id,body=excluded.body,created_at=now()`);
        else
            await tx.execute(sql `DELETE FROM app.review_feedback WHERE request_id=${id}`);
        await tx.execute(sql `UPDATE app.files SET expires_at=${input.status === 'completed' ? sql `now()+interval '30 days'` : sql `NULL`} WHERE id IN(SELECT file_id FROM app.review_request_files WHERE request_id=${id})`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'review.updated','review_request',${id})`);
    });
}
export async function deleteReview(id: string, actor: string) {
    await db.transaction(async (tx) => {
        if (!(await tx.execute(sql `SELECT 1 FROM app.review_requests WHERE id=${id} FOR UPDATE`)).rows.length)
            throw new HTTPException(404, { message: 'Review not found.' });
        await tx.execute(sql `UPDATE app.files SET expires_at=now() WHERE id IN(SELECT file_id FROM app.review_request_files WHERE request_id=${id})`);
        await tx.execute(sql `DELETE FROM app.review_feedback WHERE request_id=${id}`);
        await tx.execute(sql `DELETE FROM app.review_requests WHERE id=${id}`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'review.deleted','review_request',${id})`);
    });
}
