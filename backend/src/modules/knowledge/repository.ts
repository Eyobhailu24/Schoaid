import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
export const articleRecords=sql`SELECT r.id,a.slug,r.title,r.locale,r.revision,r.published_at AS "publishedAt",
 (SELECT count(*)::int FROM app.help_chunks ch WHERE ch.revision_id=r.id) AS passages,
 CASE WHEN job.lease_expires_at>now() AND job.completed_at IS NULL THEN 'indexing'
 WHEN job.completed_at IS NULL AND job.attempts>=5 THEN 'failed'
 WHEN job.id IS NOT NULL AND job.completed_at IS NULL THEN CASE WHEN EXISTS(SELECT 1 FROM app.help_chunks ch WHERE ch.revision_id=r.id) THEN 'outdated' ELSE 'pending' END
 WHEN EXISTS(SELECT 1 FROM app.help_chunks ch WHERE ch.revision_id=r.id) THEN 'indexed' ELSE 'outdated' END AS status,
 job.last_error AS error,job.id AS "jobId"
 FROM app.help_article_revisions r JOIN app.help_articles a ON a.id=r.article_id
 LEFT JOIN LATERAL(SELECT * FROM app.outbox_jobs j WHERE kind='help_index' AND payload->>'revisionId'=r.id::text ORDER BY run_at DESC,id DESC LIMIT 1) job ON true
 WHERE r.state='published'`;
export function knowledgeList(query:ListQuery) {
  return listPage(articleRecords,query,['title','locale','revision','publishedAt','status'],['title','locale','slug'],'status');
}
export async function articleDetails(id:string) {
  const [article]=(await db.execute(sql`WITH records AS (${articleRecords}) SELECT * FROM records WHERE id=${id}`)).rows;
  if(!article) return null;
  const passages=(await db.execute(sql`SELECT position,passage FROM app.help_chunks WHERE revision_id=${id} ORDER BY position`)).rows;
  return {...article,passages};
}
