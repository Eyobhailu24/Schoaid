import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import type { RoadmapDocument } from '../roadmaps/schemas.ts';
export type MediaScope = string | { slug: string; locale: string };
export type Executor = Pick<typeof db, 'execute'>;
export function scopeWhere(scope: MediaScope) {
  return typeof scope === 'string'
    ? sql`roadmap_id=${scope}`
    : sql`guide_slug=${scope.slug} AND guide_locale=${scope.locale}`;
}
export function assertScope(
  row: { roadmapId: string | null; guideSlug: string | null; guideLocale: string | null },
  scope: MediaScope,
) {
  if (
    typeof scope === 'string'
      ? row.roadmapId !== scope
      : row.guideSlug !== scope.slug || row.guideLocale !== scope.locale
  )
    throw new HTTPException(404, { message: 'Media not found.' });
}
export async function lockScope(scope: MediaScope, tx: Executor) {
  if (typeof scope === 'string') {
    const [row] = (
      await tx.execute<{ draft: RoadmapDocument }>(
        sql`SELECT draft FROM app.roadmaps WHERE id=${scope} FOR UPDATE`,
      )
    ).rows;
    if (!row) throw new HTTPException(404, { message: 'Roadmap not found.' });
    return row.draft;
  }
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${'guide:' + scope.slug},24))`,
  );
  if (
    !(
      await tx.execute(
        sql`SELECT 1 FROM app.content_drafts WHERE kind='guide' AND slug=${scope.slug} AND locale=${scope.locale} UNION ALL SELECT 1 FROM app.guide_revisions r JOIN app.guides g ON g.id=r.guide_id WHERE g.slug=${scope.slug} AND r.locale=${scope.locale} LIMIT 1`,
      )
    ).rows.length
  )
    throw new HTTPException(404, { message: 'Save the guide draft before adding media.' });
}
export async function referenced(
  scope: MediaScope,
  id: string,
  tx: Executor,
  publishedOnly = false,
) {
  const query =
    typeof scope === 'string'
      ? sql`SELECT document FROM (SELECT document FROM app.roadmap_revisions WHERE roadmap_id=${scope} UNION ALL SELECT draft FROM app.roadmaps WHERE id=${scope} AND NOT ${publishedOnly}) docs WHERE jsonb_path_exists(document,'$.stages[*].steps[*].media[*] ? (@.mediaId == $media)',jsonb_build_object('media',${id}::text)) LIMIT 1`
      : sql`SELECT 1 FROM app.guide_steps s JOIN app.guide_revisions r ON r.id=s.revision_id JOIN app.guides g ON g.id=r.guide_id WHERE g.slug=${scope.slug} AND r.locale=${scope.locale} AND s.media @> ${JSON.stringify([{ mediaId: id }])}::jsonb UNION ALL SELECT 1 FROM app.content_drafts WHERE NOT ${publishedOnly} AND kind='guide' AND slug=${scope.slug} AND locale=${scope.locale} AND jsonb_path_exists(input,'$.steps[*].media[*] ? (@.mediaId == $media)',jsonb_build_object('media',${id}::text)) LIMIT 1`;
  return (await tx.execute(query)).rows.length > 0;
}
export async function validateGuideMedia(
  content: { slug: string; locale: string; steps: { media?: { mediaId: string }[] }[] },
  tx: Executor,
) {
  const ids = [...new Set(content.steps.flatMap((s) => (s.media ?? []).map((m) => m.mediaId)))];
  if (!ids.length) return;
  const rows = (
    await tx.execute(
      sql`SELECT id FROM app.roadmap_media WHERE guide_slug=${content.slug} AND guide_locale=${content.locale} AND status='ready' AND id=ANY(${sql`ARRAY[${sql.join(
        ids.map((id) => sql`${id}`),
        sql`,`,
      )}]::uuid[]`}) FOR SHARE`,
    )
  ).rows;
  if (rows.length !== ids.length)
    throw new HTTPException(400, { message: 'Choose ready media belonging to this guide.' });
  await tx.execute(
    sql`UPDATE app.roadmap_media SET expires_at=NULL WHERE guide_slug=${content.slug} AND guide_locale=${content.locale} AND id=ANY(${sql`ARRAY[${sql.join(
      ids.map((id) => sql`${id}`),
      sql`,`,
    )}]::uuid[]`})`,
  );
}
