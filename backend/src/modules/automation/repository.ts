import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { listPage, type ListQuery } from '../../routes/list.ts';
export const jobRecords = sql`SELECT id,kind,run_at AS "runAt",last_attempt_at AS "lastAttemptAt",attempts,last_error AS error,
 completed_at AS "completedAt",CASE WHEN completed_at IS NOT NULL THEN 'completed'
 WHEN lease_expires_at>now() THEN 'running' WHEN attempts>=5 THEN 'failed'
 WHEN last_error IS NOT NULL THEN 'retrying' ELSE 'pending' END AS status FROM app.outbox_jobs`;
// An attempt must not remain visually running forever after its lease/process was lost.
export const runRecords=sql`SELECT r.id,r.kind,r.job_id AS "jobId",r.started_at AS "startedAt",r.completed_at AS "completedAt",r.error,
 CASE WHEN r.status='running' AND ((r.job_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM app.outbox_jobs j WHERE j.id=r.job_id AND j.completed_at IS NULL AND j.lease_expires_at>now() AND j.last_attempt_at<=r.started_at))
 OR (r.job_id IS NULL AND r.started_at<now()-interval '2 hours')) THEN 'interrupted' ELSE r.status END AS status FROM app.automation_runs r`;
export function jobsList(query: ListQuery) {
  return listPage(jobRecords, query, ['runAt','kind','status','attempts','completedAt'], ['kind','error'], 'status');
}
export function runsList(query: ListQuery) {
  return listPage(runRecords,
    query,['startedAt','kind','status','completedAt'],['kind','error'],'status');
}
export async function workerHealth() {
  return (await db.execute(sql`SELECT max(seen_at) AS "lastSeen",COALESCE(max(seen_at)>now()-interval '90 seconds',false) AS online FROM app.worker_heartbeats`)).rows[0];
}
export async function taskRecords() {
  return (await db.execute(sql`WITH executions AS (${runRecords}),kinds AS (SELECT unnest(ARRAY['roadmap_coverage','roadmap_media','roadmap_sources','roadmap_draft','help_index','discovery_scan','receipt_ocr','payment_notice','deadline_update','cleanup','reconciliation','account_retention','discovery_retry']) AS kind)
  SELECT k.kind AS id,k.kind,(SELECT count(*)::int FROM app.outbox_jobs j WHERE j.kind=k.kind AND completed_at IS NULL AND attempts<5) AS pending,
  (SELECT count(*)::int FROM app.outbox_jobs j WHERE j.kind=k.kind AND completed_at IS NULL AND attempts>=5) AS failed,
  latest.status,latest."startedAt",latest."completedAt",latest.error
  FROM kinds k LEFT JOIN LATERAL(SELECT * FROM executions r WHERE r.kind=k.kind ORDER BY "startedAt" DESC LIMIT 1) latest ON true`)).rows;
}
export function tasksList(query:ListQuery) {
  return listPage(sql`WITH executions AS (${runRecords}),kinds AS (SELECT unnest(ARRAY['roadmap_coverage','roadmap_media','roadmap_sources','roadmap_draft','help_index','discovery_scan','receipt_ocr','payment_notice','deadline_update','cleanup','reconciliation','account_retention','discovery_retry']) AS kind)
    SELECT k.kind AS id,k.kind,latest.status,latest."startedAt",latest.error FROM kinds k
    LEFT JOIN LATERAL(SELECT status,"startedAt",error FROM executions r WHERE r.kind=k.kind ORDER BY "startedAt" DESC LIMIT 1) latest ON true`,
    query,['kind','status','startedAt'],['kind'],'status');
}
