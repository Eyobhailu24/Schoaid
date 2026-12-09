import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { workerHealth } from '../automation/repository.ts';
import { articleRecords } from './repository.ts';
import { knowledgeSettings } from './settings.ts';
export async function knowledgeOverview() {
  const [worker,settings,counts]=await Promise.all([workerHealth(),knowledgeSettings(),db.execute(sql`WITH records AS (${articleRecords}) SELECT status,count(*)::int AS count FROM records GROUP BY status`)]);
  const [platform]=(await db.execute(sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE published IS NOT NULL AND state<>'archived')::int AS published,count(*) FILTER(WHERE state='draft')::int AS draft,count(*) FILTER(WHERE state='archived')::int AS archived FROM app.platform_guidance`)).rows;
  return {worker,settings,counts:counts.rows,platform,providerConfigured:Boolean(process.env.XKIRO_API_KEY?.trim()),retrieval:'postgresql-full-text'};
}
export async function reindexArticle(id:string,actor:string) {
  return db.transaction(async tx=>{
    const [revision]=(await tx.execute(sql`SELECT id FROM app.help_article_revisions WHERE id=${id} AND state='published' FOR UPDATE`)).rows;
    if(!revision) throw new HTTPException(404,{message:'Published revision not found.'});
    const [job]=(await tx.execute<{id:string}>(sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload)
      VALUES('help_index',${'help-index:'+id},jsonb_build_object('revisionId',${id}::text))
      ON CONFLICT(idempotency_key) DO UPDATE SET attempts=0,run_at=now(),completed_at=NULL,last_error=NULL
      WHERE app.outbox_jobs.lease_expires_at IS NULL OR app.outbox_jobs.lease_expires_at<now() RETURNING id`)).rows;
    if(!job) throw new HTTPException(409,{message:'This revision is already being indexed.'});
    await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'knowledge.reindex_requested','help_revision',${id})`);
    return job;
  });
}
