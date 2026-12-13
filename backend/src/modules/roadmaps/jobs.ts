import { createHash, randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { sourcePage } from '../../integrations/source-pages.ts';
import { getRoadmap } from './repository.ts';
import { generateRoadmap } from '../../integrations/roadmap-draft.ts';
import { knowledgeSettings } from '../knowledge/settings.ts';
import { saveRoadmap } from './service.ts';
export async function requestRoadmapJob(
  roadmap: string,
  kind: 'roadmap_sources' | 'roadmap_draft',
  actor: string,
) {
  const row = await getRoadmap(roadmap);
  if (!row.draft.sources.length)
    throw new HTTPException(400, { message: 'Add official sources first.' });
  if (kind === 'roadmap_draft' && row.state === 'archived')
    throw new HTTPException(409, {
      message: 'Duplicate this archived roadmap first.',
    });
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${'roadmap-job:' + kind + ':' + roadmap}))`,
    );
    const locked = (
      await tx.execute<{ version: number }>(
        sql`SELECT version FROM app.roadmaps WHERE id=${roadmap} FOR SHARE`,
      )
    ).rows[0];
    if (!locked || locked.version !== row.version)
      throw new HTTPException(409, {
        message: 'The roadmap changed. Reload before requesting work.',
      });
    const [existing] = (
      await tx.execute<{ id: string }>(
        sql`SELECT id FROM app.outbox_jobs WHERE kind=${kind} AND payload->>'roadmapId'=${roadmap} AND NOT(payload?'sourceId') AND completed_at IS NULL AND attempts<5 AND (${kind}='roadmap_sources' OR payload->>'version'=${String(row.version)}) LIMIT 1`,
      )
    ).rows;
    if (existing) return existing;
    const [job] = (
      await tx.execute<{ id: string }>(
        sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES(${kind},${kind + ':' + roadmap + ':' + row.version + ':' + randomUUID()},${JSON.stringify({ roadmapId: roadmap, version: String(row.version), actorId: actor })}::jsonb) RETURNING id`,
      )
    ).rows;
    await tx.execute(
      sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'roadmap.job.requested','roadmap',${roadmap})`,
    );
    return job;
  });
}
export async function checkRoadmapSources(
  roadmap: string,
  sourceId?: string,
  sourceUrl?: string,
  run?: string,
) {
  const row = await getRoadmap(roadmap);
  const published = (
    await db.execute<{ sources: typeof row.draft.sources }>(
      sql`SELECT DISTINCT document->'sources' AS sources FROM app.roadmap_revisions v WHERE roadmap_id=${roadmap} AND (v.id=${row.publishedRevisionId} OR EXISTS(SELECT 1 FROM app.application_roadmaps j WHERE j.revision_id=v.id))`,
    )
  ).rows;
  const sources = [
    ...new Map(
      [...row.draft.sources, ...published.flatMap((r) => r.sources)].map(
        (s) => [s.id + ':' + s.url, s],
      ),
    ).values(),
  ];
  if (!sourceId) {
    for (const source of sources)
      await db.execute(
        sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('roadmap_sources',${'roadmap-source:' + run + ':' + source.id + ':' + createHash('sha256').update(source.url).digest('hex')},${JSON.stringify({ roadmapId: roadmap, sourceId: source.id, url: source.url })}::jsonb) ON CONFLICT DO NOTHING`,
      );
    return;
  }
  for (const source of sources.filter(
    (s) => s.id === sourceId && s.url === sourceUrl,
  )) {
    try {
      const content = (await sourcePage(source.url))
        .replace(/\s+/g, ' ')
        .trim();
      if (content.length < 50) throw new Error('Source needs manual review.');
      const digest = createHash('sha256').update(content).digest('hex');
      await db.execute(sql`INSERT INTO app.roadmap_source_checks(roadmap_id,source_id,url,digest,content,checked_at) VALUES(${roadmap},${source.id},${source.url},${digest},${content},now())
   ON CONFLICT(roadmap_id,source_id,url) DO UPDATE SET changed=CASE WHEN app.roadmap_source_checks.digest IS NOT NULL AND app.roadmap_source_checks.digest<>excluded.digest THEN true ELSE app.roadmap_source_checks.changed END,digest=excluded.digest,content=excluded.content,checked_at=now(),error=NULL`);
    } catch {
      await db.execute(sql`INSERT INTO app.roadmap_source_checks(roadmap_id,source_id,url,error,checked_at) VALUES(${roadmap},${source.id},${source.url},'Automatic check unavailable. Verify this source manually.',now())
 ON CONFLICT(roadmap_id,source_id,url) DO UPDATE SET error=excluded.error,checked_at=now()`);
    }
  }
}
export async function sourceStatus(roadmap: string) {
  return (
    await db.execute(
      sql`SELECT c.source_id AS "sourceId",c.url,c.digest,c.checked_at AS "checkedAt",c.changed,c.error FROM app.roadmap_source_checks c WHERE c.roadmap_id=${roadmap} AND EXISTS(SELECT 1 FROM (SELECT r.draft AS document FROM app.roadmaps r WHERE r.id=${roadmap} UNION ALL SELECT v.document FROM app.roadmap_revisions v JOIN app.roadmaps r ON r.published_revision_id=v.id WHERE r.id=${roadmap}) docs CROSS JOIN LATERAL jsonb_array_elements(docs.document->'sources') source WHERE source->>'id'=c.source_id::text AND source->>'url'=c.url) ORDER BY c.changed DESC,c.checked_at DESC,c.source_id,c.url LIMIT 120`,
    )
  ).rows;
}
export async function roadmapJobStatus(roadmap: string, id: string) {
  const [row] = (
    await db.execute(
      sql`SELECT id,kind,last_error AS error,CASE WHEN completed_at IS NOT NULL THEN 'completed' WHEN lease_expires_at>now() THEN 'running' WHEN attempts>=5 THEN 'failed' ELSE 'pending' END AS status FROM app.outbox_jobs WHERE id=${id} AND payload->>'roadmapId'=${roadmap} AND kind IN ('roadmap_draft','roadmap_sources')`,
    )
  ).rows;
  if (!row) throw new HTTPException(404, { message: 'Job not found.' });
  return row;
}
export async function acknowledgeSource(
  roadmap: string,
  source: string,
  digest: string,
) {
  const result = await db.execute(
    sql`UPDATE app.roadmap_source_checks SET changed=false WHERE roadmap_id=${roadmap} AND source_id=${source} AND digest=${digest} RETURNING source_id`,
  );
  if (!result.rows.length)
    throw new HTTPException(409, {
      message:
        'Check the current official source before acknowledging this change.',
    });
  return { saved: true };
}
export async function scheduleRoadmapSources() {
  await db.execute(sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload)
 SELECT 'roadmap_sources','roadmap-sources:'||id||':'||to_char(now() AT TIME ZONE 'UTC','IYYY-IW'),jsonb_build_object('roadmapId',id::text)
 FROM app.roadmaps WHERE state<>'archived' AND published_revision_id IS NOT NULL ON CONFLICT DO NOTHING`);
}
export async function draftRoadmap(
  roadmap: string,
  version: number,
  actor: string,
) {
  const row = await getRoadmap(roadmap);
  if (row.version !== version)
    throw new Error('Roadmap changed while draft job was queued.');
  if (
    !(
      await db.execute<{ allowed: boolean }>(
        sql`SELECT app.has_permission(${actor},'roadmaps.edit') AND app.has_permission(${actor},'roadmaps.read') AND app.has_permission(${actor},'staff.enter') AND NOT EXISTS(SELECT 1 FROM app.user_controls WHERE user_id=${actor} AND status<>'active') AS allowed`,
      )
    ).rows[0].allowed
  )
    throw new Error('Draft editor no longer has access.');
  const settings = await knowledgeSettings();
  if (!settings.generationEnabled || !process.env.XKIRO_API_KEY?.trim())
    throw new Error('Assistant generation is disabled.');
  const [budget] = (
    await db.execute<{ hits: number }>(
      sql`INSERT INTO app.chat_limits(bucket_key,hits,expires_at) VALUES('provider:day',1,now()+interval '1 day') ON CONFLICT(bucket_key) DO UPDATE SET hits=CASE WHEN app.chat_limits.expires_at<=now() THEN 1 ELSE app.chat_limits.hits+1 END,expires_at=CASE WHEN app.chat_limits.expires_at<=now() THEN excluded.expires_at ELSE app.chat_limits.expires_at END RETURNING hits`,
    )
  ).rows;
  if (budget.hits > settings.dailyLimit)
    throw new Error('Daily AI limit reached.');
  const checks = (
    await db.execute<{ sourceId: string; url: string; content: string }>(
      sql`SELECT source_id AS "sourceId",url,content FROM app.roadmap_source_checks WHERE roadmap_id=${roadmap} AND error IS NULL AND content<>'' AND checked_at>now()-interval '7 days'`,
    )
  ).rows;
  const sources = row.draft.sources
    .flatMap((s) => {
      const check = checks.find((c) => c.sourceId === s.id && c.url === s.url);
      return check
        ? [{ id: s.id, title: s.title, text: check.content.slice(0, 6000) }]
        : [];
    })
    .slice(0, 6);
  if (!sources.length)
    throw new Error(
      'Run official-source checks before requesting an AI draft.',
    );
  const reply = await generateRoadmap(row.draft, sources);
  if (
    reply.stages.length !== row.draft.stages.length ||
    reply.stages.some(
      (s) =>
        !row.draft.stages.some(
          (old) =>
            old.id === s.id &&
            old.steps.length === s.steps.length &&
            s.steps.every((p) => old.steps.some((op) => op.id === p.id)),
        ),
    ) ||
    new Set(reply.stages.map((s) => s.id)).size !== reply.stages.length
  )
    throw new Error('Draft structure changed.');
  await saveRoadmap(
    {
      ...row.draft,
      title: reply.title,
      summary: reply.summary,
      stages: row.draft.stages.map((s) => {
        const draft = reply.stages.find((d) => d.id === s.id)!;
        if (new Set(draft.steps.map((p) => p.id)).size !== draft.steps.length)
          throw new Error('Duplicate draft steps.');
        return {
          ...s,
          title: draft.title,
          description: draft.description,
          steps: s.steps.map((step) => ({
            ...step,
            ...draft.steps.find((p) => p.id === step.id),
            reviewed: false,
          })),
        };
      }),
    },
    actor,
    roadmap,
    version,
  );
}
