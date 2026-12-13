import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { paginate, type PageQuery } from '../../routes/pagination.ts';
import { reviewAllowances } from '../billing/settings.ts';
import { requireFeature } from '../billing/access.ts';

export async function submitReview(user: string, kind: 'document' | 'essay', note: string, fileId: string) {
  await requireFeature(user, kind === 'document' ? 'document_reviews' : 'essay_reviews');
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${user},7))`);
    const [grant]=(await tx.execute<{id:string;starts_at:Date}>(sql`SELECT id,starts_at FROM app.plan_access_grants
      WHERE user_id=${user} AND revoked_at IS NULL AND starts_at<=now() AND ends_at>now()
      AND EXISTS(SELECT 1 FROM app.plan_features f WHERE f.plan_code=app.plan_access_grants.plan_code AND f.feature_code=${kind==='document'?'document_reviews':'essay_reviews'}) ORDER BY starts_at DESC LIMIT 1 FOR UPDATE`)).rows;
    if(!grant)throw new HTTPException(403,{message:'Premium access is required.'});
    const limit=(await reviewAllowances())[kind];
    const [usage]=(await tx.execute<{used:number}>(sql`SELECT count(*)::int AS used FROM app.review_requests
     WHERE user_id=${user} AND kind=${kind} AND created_at>=${grant.starts_at} AND (access_grant_id=${grant.id} OR access_grant_id IS NULL)`)).rows;
    if(usage.used>=limit)throw new HTTPException(403,{message:'Your review allowance for this access period is used up.'});
    const pending = await tx.execute(sql`SELECT id FROM app.review_requests WHERE user_id=${user} AND kind=${kind} AND status<>'completed' LIMIT 1`);
    if (pending.rows.length) throw new HTTPException(409, { message: 'You already have a review of this type in progress.' });
    const file = await tx.execute(sql`UPDATE app.files SET expires_at=NULL WHERE id=${fileId} AND uploaded_by=${user}
      AND status='ready' AND purpose='premium_review' AND expires_at>=now() RETURNING id`);
    if (!file.rows.length) throw new HTTPException(400, { message: 'Upload your file again.' });
    const [request] = (await tx.execute<{ id: string }>(sql`INSERT INTO app.review_requests (user_id,kind,notes,access_grant_id)
      VALUES (${user},${kind},${note},${grant.id}) RETURNING id`)).rows;
    await tx.execute(sql`INSERT INTO app.review_request_files (request_id,file_id) VALUES (${request.id},${fileId})`);
    return request;
  });
}

export async function reviews(user: string | undefined, query: PageQuery) {
  return paginate(sql`SELECT r.id,r.kind,r.notes,r.status,r.created_at AS "createdAt",r.assigned_to AS "assignedTo",
    feedback.body AS feedback,u.name AS student,
    (SELECT file_id FROM app.review_request_files WHERE request_id=r.id LIMIT 1) AS "fileId"
    FROM app.review_requests r JOIN public."user" u ON u.id=r.user_id LEFT JOIN app.review_feedback feedback ON feedback.request_id=r.id
    WHERE (${user ?? null}::text IS NULL OR r.user_id=${user ?? null})`, query, sql`"createdAt" DESC, id`);
}

export async function reviewFile(id: string, actor: string, staff: boolean) {
  const [item] = (await db.execute<{ file_id: string }>(sql`SELECT file_id FROM app.review_request_files f
    JOIN app.review_requests r ON r.id=f.request_id WHERE r.id=${id} AND (${staff} OR r.user_id=${actor}) LIMIT 1`)).rows;
  if (!item) throw new HTTPException(404, { message: 'Review file not found.' });
  return item.file_id;
}
export async function ownReview(id:string,user:string){const [item]=(await db.execute(sql`SELECT r.id,r.kind,r.notes,r.status,r.created_at AS "createdAt",f.body AS feedback FROM app.review_requests r LEFT JOIN app.review_feedback f ON f.request_id=r.id WHERE r.id=${id} AND r.user_id=${user}`)).rows;if(!item)throw new HTTPException(404,{message:'Review not found.'});return item;}

export async function writeReview(id: string, actor: string, feedback?: string) {
  await db.transaction(async (tx) => {
    const result = await tx.execute(sql`UPDATE app.review_requests SET assigned_to=${actor},status=${feedback ? 'completed' : 'in_review'}
      WHERE id=${id} AND user_id<>${actor} AND status<>'completed' AND (assigned_to IS NULL OR assigned_to=${actor}) RETURNING id`);
    if (!result.rows.length) throw new HTTPException(409, { message: 'This request is unavailable or assigned to another reviewer.' });
    if (feedback) {
      await tx.execute(sql`INSERT INTO app.review_feedback (request_id,reviewer_id,body) VALUES (${id},${actor},${feedback})`);
      await tx.execute(sql`UPDATE app.files SET expires_at=now()+interval '30 days'
        WHERE id IN (SELECT file_id FROM app.review_request_files WHERE request_id=${id})`);
    }
    await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES
      (${actor},${feedback ? 'review.completed' : 'review.assigned'},'review_request',${id})`);
  });
}
