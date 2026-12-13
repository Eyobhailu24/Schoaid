import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { listPage, type ListQuery } from '../../routes/list.ts';
import type { RoadmapDocument, Answers } from './schemas.ts';
export type RoadmapRow = {
  id: string;
  title: string;
  locale: 'en' | 'am';
  country: string | null;
  state: string;
  draft: RoadmapDocument;
  version: number;
  revision: number;
  publishedRevisionId: string | null;
  updatedAt: string;
};
export const roadmapRecords = sql`SELECT id,title,locale,country,state,version,revision,published_revision_id AS "publishedRevisionId",updated_at AS "updatedAt" FROM app.roadmaps`;
export function listRoadmaps(query: ListQuery, cycle?: string) {
  return listPage(
    sql`${roadmapRecords} WHERE (${cycle ?? null}::uuid IS NULL OR EXISTS(SELECT 1 FROM app.roadmap_links l WHERE l.roadmap_id=app.roadmaps.id AND l.cycle_id=${cycle ?? null}::uuid))`,
    query,
    ['title', 'locale', 'country', 'state', 'updatedAt'],
    ['title', 'locale', 'country'],
    'state',
  );
}
export async function roadmapAvailability(locale: string) {
  return (
    await db.execute<{ available: boolean }>(
      sql`SELECT EXISTS(SELECT 1 FROM app.roadmaps r JOIN app.roadmap_revisions v ON v.id=r.published_revision_id CROSS JOIN LATERAL jsonb_array_elements_text(v.document->'cycleIds') link JOIN app.scholarship_cycles c ON c.id=link.value::uuid WHERE r.state<>'archived' AND c.state='published' AND v.document->>'locale' IN (${locale},'en')) AS available`,
    )
  ).rows[0];
}
export async function getRoadmap(
  id: string,
  executor: Pick<typeof db, 'execute'> = db,
) {
  const [row] = (
    await executor.execute<RoadmapRow>(
      sql`SELECT *,published_revision_id AS "publishedRevisionId",updated_at AS "updatedAt" FROM app.roadmaps WHERE id=${id}`,
    )
  ).rows;
  if (!row) throw new HTTPException(404, { message: 'Roadmap not found.' });
  return row;
}
export function revisionHistory(id: string, query: ListQuery) {
  return listPage(
    sql`SELECT id,revision,published_at AS "publishedAt" FROM app.roadmap_revisions WHERE roadmap_id=${id}`,
    query,
    ['revision', 'publishedAt'],
    ['revision'],
  );
}
export async function revisionDocument(roadmap: string, revision: string) {
  const [row] = (
    await db.execute<{ document: RoadmapDocument }>(
      sql`SELECT document FROM app.roadmap_revisions WHERE roadmap_id=${roadmap} AND id=${revision}`,
    )
  ).rows;
  if (!row) throw new HTTPException(404, { message: 'Revision not found.' });
  return row;
}
export function linkedCycles(id: string) {
  return db
    .execute(
      sql`SELECT c.id,COALESCE(t.title,s.slug)||' · '||c.cycle_key AS label FROM app.roadmap_links l JOIN app.scholarship_cycles c ON c.id=l.cycle_id JOIN app.scholarships s ON s.id=c.scholarship_id LEFT JOIN app.cycle_translations t ON t.cycle_id=c.id AND t.locale='en' WHERE l.roadmap_id=${id} ORDER BY label`,
    )
    .then((result) => result.rows);
}
export function draftList(
  id: string,
  kind: 'stages' | 'sources',
  query: ListQuery,
  stage?: string,
) {
  const values = stage
    ? sql`SELECT step.value,step.position FROM app.roadmaps r CROSS JOIN LATERAL jsonb_array_elements(r.draft->'stages') s CROSS JOIN LATERAL jsonb_array_elements(s->'steps') WITH ORDINALITY step(value,position) WHERE r.id=${id} AND s->>'id'=${stage}`
    : sql`SELECT entry.value,entry.position FROM app.roadmaps r CROSS JOIN LATERAL jsonb_array_elements(r.draft->${kind}) WITH ORDINALITY entry(value,position) WHERE r.id=${id}`;
  return listPage(
    sql`SELECT value->>'id' AS id,value->>'title' AS title,value->>'url' AS url,value->>'verifiedOn' AS "verifiedOn",position FROM (${values}) entries`,
    query,
    ['position','title', 'verifiedOn'],
    ['title', 'url'],
  );
}
export function mediaList(id: string, query: ListQuery) {
  return listPage(
    sql`SELECT id,title,mime,source_kind AS "sourceKind",status,created_at AS "createdAt" FROM app.roadmap_media WHERE roadmap_id=${id} AND status<>'deleted'`,
    query,
    ['title', 'mime', 'sourceKind', 'status', 'createdAt'],
    ['title', 'mime'],
    'status',
  );
}
export function coverage(query: ListQuery) {
  return listPage(
    sql`SELECT c.id,s.slug,s.provider_name AS provider,s.destination_country AS country,c.cycle_key AS cycle,
 COALESCE((SELECT title FROM app.cycle_translations WHERE cycle_id=c.id AND locale='en'),s.slug) AS title,
 CASE WHEN EXISTS(SELECT 1 FROM app.roadmaps r JOIN app.roadmap_revisions v ON v.id=r.published_revision_id WHERE v.document->'cycleIds' @> jsonb_build_array(c.id::text) AND r.state<>'archived') THEN 'published'
 WHEN EXISTS(SELECT 1 FROM app.roadmap_links l JOIN app.roadmaps r ON r.id=l.roadmap_id WHERE l.cycle_id=c.id AND r.state<>'archived') THEN 'draft' ELSE 'missing' END AS status
 FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id`,
    query,
    ['title', 'country', 'cycle', 'status'],
    ['title', 'provider', 'country'],
    'status',
  );
}
export type JourneyRow = {
  applicationId: string;
  roadmapId: string;
  revisionId: string;
  answers: Answers;
  version: number;
  document: RoadmapDocument;
  latestRevisionId: string | null;
  latestRevision: number;
  archived: boolean;
};
export async function getJourney(user: string, application: string) {
  const [row] = (
    await db.execute<JourneyRow>(sql`SELECT j.application_id AS "applicationId",j.roadmap_id AS "roadmapId",j.revision_id AS "revisionId",j.answers,j.version,v.document,
 CASE WHEN latest.document->'cycleIds' @> jsonb_build_array(a.cycle_id::text) THEN r.published_revision_id ELSE j.revision_id END AS "latestRevisionId",
 CASE WHEN latest.document->'cycleIds' @> jsonb_build_array(a.cycle_id::text) THEN r.revision ELSE v.revision END AS "latestRevision",r.state='archived' AS archived
 FROM app.application_roadmaps j JOIN app.applications a ON a.id=j.application_id JOIN app.roadmap_revisions v ON v.id=j.revision_id JOIN app.roadmaps r ON r.id=j.roadmap_id LEFT JOIN app.roadmap_revisions latest ON latest.id=r.published_revision_id
 WHERE a.user_id=${user} AND a.id=${application}`)
  ).rows;
  if (!row)
    throw new HTTPException(404, {
      message: 'Your application roadmap was not found.',
    });
  return row;
}
export type Progress = {
  stepId: string;
  title: string;
  status: 'pending' | 'complete' | 'skipped';
  note: string;
};
export async function getProgress(application: string) {
  return (
    await db.execute<Progress>(
      sql`SELECT step_id AS "stepId",title,status,note FROM app.roadmap_progress WHERE application_id=${application}`,
    )
  ).rows;
}
export async function sourceWarnings(
  roadmap: string,
  document: RoadmapDocument,
) {
  const checks = (
    await db.execute<{ sourceId: string; url: string }>(
      sql`SELECT source_id AS "sourceId",url FROM app.roadmap_source_checks c WHERE roadmap_id=${roadmap} AND changed AND EXISTS(SELECT 1 FROM jsonb_array_elements(${JSON.stringify(document.sources)}::jsonb) source WHERE source->>'id'=c.source_id::text AND source->>'url'=c.url)`,
    )
  ).rows;
  const old = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10);
  return document.sources
    .filter(
      (s) =>
        !s.verifiedOn ||
        s.verifiedOn < old ||
        checks.some((c) => c.sourceId === s.id && c.url === s.url),
    )
    .map((s) => s.id);
}
