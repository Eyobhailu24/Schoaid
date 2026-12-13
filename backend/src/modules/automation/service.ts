import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db, pool } from '../../db/client.ts';
import { workerHealth, taskRecords, jobRecords,runRecords } from './repository.ts';
import { integrationReadiness } from '../../config/integrations.ts';
export async function automationOverview() {
  const [worker,tasks,counts] = await Promise.all([workerHealth(),taskRecords(),db.execute(sql`WITH records AS (${jobRecords}) SELECT status,count(*)::int AS count FROM records GROUP BY status`)]);
  return {worker,tasks,counts:counts.rows,providers:integrationReadiness().filter(item=>['email','ocr','help','storage','telebirr','appleStore','googlePlay'].includes(item.id)).map(({id,status})=>({id,status}))};
}
export async function readJob(id: string) {
  const [job] = (await db.execute(sql`WITH records AS (${jobRecords}) SELECT * FROM records WHERE id=${id}`)).rows;
  if(!job) throw new HTTPException(404,{message:'Job not found.'});
  const history = (await db.execute(sql`WITH records AS (${runRecords}) SELECT id,status,"startedAt","completedAt",error FROM records WHERE "jobId"=${id} ORDER BY "startedAt" DESC LIMIT 50`)).rows;
  return {...job,history};
}
export async function readRun(id:string) {
  const [run]=(await db.execute(sql`WITH records AS (${runRecords}) SELECT * FROM records WHERE id=${id}`)).rows;
  if(!run)throw new HTTPException(404,{message:'Run not found.'});
  return run;
}
export async function retryJob(id: string, actor: string) {
  await db.transaction(async tx=>{
    // The same job and provider idempotency key are reused. Completed and leased jobs cannot be replayed.
    const result = await tx.execute(sql`UPDATE app.outbox_jobs SET attempts=0,run_at=now(),last_error=NULL
      WHERE id=${id} AND completed_at IS NULL AND attempts>0 AND last_error IS NOT NULL
      AND (lease_expires_at IS NULL OR lease_expires_at<now())
      AND kind IN('roadmap_coverage','roadmap_media','roadmap_sources','roadmap_draft','help_index','discovery_scan','receipt_ocr','payment_notice','deadline_update') RETURNING id`);
    if(!result.rows.length) throw new HTTPException(409,{message:'Only failed or retrying, unleased jobs can be retried.'});
    await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'automation.retried','job',${id})`);
  });
}
export async function requestDiscovery(actor: string) {
  return db.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(901240715)`);
    if((await tx.execute(sql`SELECT id FROM app.outbox_jobs WHERE kind='discovery_scan' AND completed_at IS NULL AND attempts<5 LIMIT 1`)).rows.length)
      throw new HTTPException(409,{message:'A discovery scan is already queued or running.'});
    const [job] = (await tx.execute<{id:string}>(sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('discovery_scan','discovery-manual:'||gen_random_uuid(),'{}') RETURNING id`)).rows;
    await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'automation.requested','job',${job.id})`);
    return job;
  });
}
export async function trackedRun(kind: string, work:()=>Promise<unknown>, jobId?: string) {
  const [run]=(await db.execute<{id:string}>(sql`INSERT INTO app.automation_runs(kind,job_id,status) VALUES(${kind},${jobId??null},'running') RETURNING id`)).rows;
  try {
    await work();
    await db.execute(sql`UPDATE app.automation_runs SET status='completed',completed_at=now() WHERE id=${run.id}`);
  } catch(error) {
    // Store a safe classification, never provider response bodies or job payloads.
    await db.execute(sql`UPDATE app.automation_runs SET status='failed',completed_at=now(),error=${safeJobError(error)} WHERE id=${run.id}`);
    throw error;
  }
}
export function safeJobError(error: unknown) {
  if(error instanceof HTTPException && error.status===503) return 'Provider unavailable. Check integration configuration.';
  return 'Task failed. Check provider configuration and worker logs before retrying.';
}
export async function maintenanceRun(kind: string, work:()=>Promise<unknown>) {
  // Session advisory locks prevent overlapping maintenance across worker processes.
  const connection=await pool.connect();
  let locked=false;
  try {
    locked=(await connection.query('SELECT pg_try_advisory_lock(hashtextextended($1,28)) AS locked',[kind])).rows[0].locked;
    if(locked) await trackedRun(kind,work);
  } finally {
    if(locked) await connection.query('SELECT pg_advisory_unlock(hashtextextended($1,28))',[kind]);
    connection.release();
  }
}
