import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { currentAccess, requireFeature } from '../billing/access.ts';
import { privateBucket } from '../../integrations/storage.ts';
import {
  materialize,
  validateDocument,
  applicability,
  revisionChanges,
  resumeStep,
  descendants,
} from './rules.ts';
import {
  getJourney,
  getProgress,
  getRoadmap,
  sourceWarnings,
  type JourneyRow,
} from './repository.ts';
import {
  documentInput,
  type Answers,
  type DocumentInput,
  type RoadmapDocument,
} from './schemas.ts';
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
async function audit(tx: Tx, actor: string, action: string, id: string) {
  await tx.execute(
    sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},${action},'roadmap',${id})`,
  );
}
export async function saveRoadmap(
  input: DocumentInput,
  actor: string,
  id?: string,
  version?: number,
  executor?: Tx,
) {
  const doc = materialize(documentInput.parse(input));
  validateDocument(doc);
  const work = async (tx: Tx) => {
    if (id) {
      const [previous] = (
        await tx.execute<{ draft: RoadmapDocument }>(
          sql`SELECT draft FROM app.roadmaps WHERE id=${id} AND version=${version ?? 0} FOR UPDATE`,
        )
      ).rows;
      if (!previous)
        throw new HTTPException(409, {
          message: 'This roadmap changed. Reload before saving.',
        });
      const changed = doc.sources
        .filter((s) =>
          previous.draft.sources.some(
            (old) => old.id === s.id && old.url !== s.url,
          ),
        )
        .map((s) => s.id);
      for (const stage of doc.stages)
        for (const step of stage.steps)
          if (step.sourceIds.some((id) => changed.includes(id)))
            step.reviewed = false;
    }
    const [row] = (
      id
        ? await tx.execute<{
            id: string;
          }>(sql`UPDATE app.roadmaps SET title=${doc.title},locale=${doc.locale},country=${doc.country},draft=${JSON.stringify(doc)}::jsonb,
    state=CASE WHEN state='archived' THEN 'archived' ELSE 'draft' END,version=version+1,updated_at=now() WHERE id=${id} AND version=${version ?? 0} RETURNING id`)
        : await tx.execute<{ id: string }>(
            sql`INSERT INTO app.roadmaps(title,locale,country,draft) VALUES(${doc.title},${doc.locale},${doc.country},${JSON.stringify(doc)}::jsonb) RETURNING id`,
          )
    ).rows;
    if (!row)
      throw new HTTPException(409, {
        message: 'This roadmap changed. Reload before saving.',
      });
    if (
      (
        await tx.execute(
          sql`SELECT c.id FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id WHERE c.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(doc.cycleIds)}::jsonb)::uuid) AND (${doc.country}::text IS NULL OR s.destination_country=${doc.country})`,
        )
      ).rows.length !== new Set(doc.cycleIds).size
    )
      throw new HTTPException(400, {
        message:
          'Choose existing scholarships for the roadmap destination country.',
      });
    await tx.execute(
      sql`DELETE FROM app.roadmap_links WHERE roadmap_id=${row.id}`,
    );
    for (const cycle of new Set(doc.cycleIds))
      await tx.execute(
        sql`INSERT INTO app.roadmap_links(roadmap_id,cycle_id) VALUES(${row.id},${cycle})`,
      );
    await audit(tx, actor, 'roadmap.saved', row.id);
    return { id: row.id, document: doc, version: (version ?? 0) + 1 };
  };
  return executor ? work(executor) : db.transaction(work);
}
export async function roadmapAction(
  id: string,
  version: number,
  action: 'review' | 'publish' | 'archive' | 'delete' | 'duplicate',
  actor: string,
) {
  if (action === 'duplicate')
    return db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT id FROM app.roadmaps WHERE id=${id} FOR SHARE`,
      );
      const old = await getRoadmap(id, tx);
      if (old.version !== version)
        throw new HTTPException(409, { message: 'Reload this roadmap.' });
      const mediaIds = [
        ...new Set(
          old.draft.stages.flatMap((s) =>
            s.steps.flatMap((p) => p.media.map((m) => m.mediaId)),
          ),
        ),
      ];
      const media = (
        await tx.execute<{
          id: string;
          title: string;
          mime: string;
          size: number;
          transcript: string;
          sourceKind:string;youtubeId:string|null;
        }>(
          sql`SELECT id,title,mime,size_bytes AS size,transcript,source_kind AS "sourceKind",youtube_id AS "youtubeId" FROM app.roadmap_media WHERE roadmap_id=${id} AND status='ready' AND id IN (SELECT jsonb_array_elements_text(${JSON.stringify(mediaIds)}::jsonb)::uuid)`,
        )
      ).rows;
      if (media.length !== mediaIds.length)
        throw new HTTPException(409, {
          message:
            'Wait for attached media to finish processing before duplicating.',
        });
      const mapping = new Map(media.map((m) => [m.id, randomUUID()]));
      const copy = await saveRoadmap(
        {
          ...old.draft,
          title: old.title.slice(0, 170) + ' — copy',
          cycleIds: [],
          sources: old.draft.sources.map((s) => ({ ...s, verifiedOn: null })),
          stages: old.draft.stages.map((s) => ({
            ...s,
            steps: s.steps.map((p) => ({
              ...p,
              reviewed: false,
              media: p.media.map((m) => ({
                ...m,
                mediaId: mapping.get(m.mediaId)!,
              })),
            })),
          })),
        },
        actor,
        undefined,
        undefined,
        tx,
      );
      for (const asset of media) {
        if(asset.sourceKind==='youtube'){
          await tx.execute(sql`INSERT INTO app.roadmap_media(id,roadmap_id,title,mime,source_kind,youtube_id,size_bytes,status,transcript,uploaded_by,expires_at) VALUES(${mapping.get(asset.id)!},${copy.id},${asset.title},'video/youtube','youtube',${asset.youtubeId},0,'ready',${asset.transcript},${actor},now()+interval '30 days')`);continue;
        }
        const address = privateBucket(),
          newId = mapping.get(asset.id)!;
        await tx.execute(
          sql`INSERT INTO app.roadmap_media(id,roadmap_id,title,mime,provider,bucket,object_key,size_bytes,status,transcript,uploaded_by,expires_at) VALUES(${newId},${copy.id},${asset.title},${asset.mime},${address.provider},${address.bucket},${'staging/roadmaps/' + newId},${asset.size},'scanning',${asset.transcript},${actor},now()+interval '1 day')`,
        );
        await tx.execute(
          sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('roadmap_media',${'roadmap-media:' + newId},${JSON.stringify({ mediaId: newId, sourceId: asset.id })}::jsonb)`,
        );
      }
      return copy;
    });
  return db.transaction(async (tx) => {
    const [row] = (
      await tx.execute<{
        draft: RoadmapDocument;
        state: string;
        revision: number;
      }>(
        sql`SELECT draft,state,revision FROM app.roadmaps WHERE id=${id} AND version=${version} FOR UPDATE`,
      )
    ).rows;
    if (!row)
      throw new HTTPException(409, {
        message: 'This roadmap changed. Reload before continuing.',
      });
    if (action === 'delete') {
      if (row.revision > 0)
        throw new HTTPException(409, {
          message:
            'Archive roadmaps with published history instead of deleting them.',
        });
      if (
        (
          await tx.execute(
            sql`SELECT id FROM app.roadmap_media WHERE roadmap_id=${id} AND (status<>'deleted' OR expires_at IS NOT NULL) LIMIT 1`,
          )
        ).rows.length
      )
        throw new HTTPException(409, {
          message:
            'Remove uploaded media and let the cleanup worker finish before deleting this draft.',
        });
      await tx.execute(
        sql`UPDATE app.outbox_jobs SET completed_at=now(),lease_expires_at=NULL WHERE payload->>'roadmapId'=${id} AND completed_at IS NULL`,
      );
      await tx.execute(
        sql`DELETE FROM app.roadmap_media WHERE roadmap_id=${id}`,
      );
      await tx.execute(sql`DELETE FROM app.roadmaps WHERE id=${id}`);
    } else if (action === 'publish') {
      if (row.state !== 'in_review')
        throw new HTTPException(409, {
          message: 'Send the draft for review before publishing.',
        });
      validateDocument(row.draft, true);
      const changed = (
        await tx.execute<{ sourceId: string; url: string }>(
          sql`SELECT source_id AS "sourceId",url FROM app.roadmap_source_checks WHERE roadmap_id=${id} AND changed`,
        )
      ).rows;
      if (
        changed.some((c) =>
          row.draft.sources.some((s) => s.id === c.sourceId && s.url === c.url),
        )
      )
        throw new HTTPException(409, {
          message:
            'Review and acknowledge changed official sources before publishing.',
        });
      const media = [
        ...new Set(
          row.draft.stages.flatMap((s) =>
            s.steps.flatMap((step) => step.media.map((m) => m.mediaId)),
          ),
        ),
      ];
      if (media.length) {
        const ready = await tx.execute(
          sql`SELECT id FROM app.roadmap_media WHERE roadmap_id=${id} AND status='ready' AND id IN (SELECT jsonb_array_elements_text(${JSON.stringify(media)}::jsonb)::uuid) FOR SHARE`,
        );
        if (ready.rows.length !== media.length)
          throw new HTTPException(400, {
            message:
              'Every attachment must belong to this roadmap and finish processing.',
          });
      }
      const revisionId = randomUUID();
      await tx.execute(
        sql`INSERT INTO app.roadmap_revisions(id,roadmap_id,revision,document,actor_id) VALUES(${revisionId},${id},${row.revision + 1},${JSON.stringify(row.draft)}::jsonb,${actor})`,
      );
      await tx.execute(
        sql`UPDATE app.roadmaps SET state='published',revision=revision+1,published_revision_id=${revisionId},version=version+1,updated_at=now() WHERE id=${id}`,
      );
      await tx.execute(
        sql`UPDATE app.roadmap_media SET expires_at=NULL WHERE roadmap_id=${id} AND id IN (SELECT jsonb_array_elements_text(${JSON.stringify(media)}::jsonb)::uuid)`,
      );
      await tx.execute(
        sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('roadmap_sources',${'roadmap-published-sources:' + revisionId},${JSON.stringify({ roadmapId: id })}::jsonb) ON CONFLICT DO NOTHING`,
      );
    } else {
      if (action === 'review') {
        if (row.state === 'archived')
          throw new HTTPException(409, {
            message: 'Duplicate an archived roadmap to prepare a replacement.',
          });
        validateDocument(row.draft, true);
      }
      await tx.execute(
        sql`UPDATE app.roadmaps SET state=${action === 'review' ? 'in_review' : 'archived'},version=version+1,updated_at=now() WHERE id=${id}`,
      );
    }
    await audit(tx, actor, 'roadmap.' + action, id);
    return { id };
  });
}
export async function publicRoadmaps(cycle: string, locale: string) {
  return (
    await db.execute(sql`SELECT r.id,v.document->>'title' AS title,v.document->>'locale' AS locale,v.document->>'country' AS country,r.revision,v.document->>'summary' AS summary,
 COALESCE((SELECT jsonb_agg(jsonb_build_object('id',stage->>'id','title',stage->>'title')) FROM jsonb_array_elements(v.document->'stages') stage),'[]') AS stages
 FROM app.roadmaps r JOIN app.roadmap_revisions v ON v.id=r.published_revision_id JOIN app.scholarship_cycles c ON c.id=${cycle}
 WHERE v.document->'cycleIds' @> jsonb_build_array(c.id::text) AND c.state='published' AND r.state<>'archived' AND v.document->>'locale' IN (${locale},'en') ORDER BY (v.document->>'locale'=${locale}) DESC,v.document->>'title',r.id LIMIT 30`)
  ).rows;
}
export async function startJourney(
  user: string,
  application: string,
  roadmap: string,
) {
  await requireFeature(user, 'application_roadmaps');
  return db.transaction(async (tx) => {
    const [match] = (
      await tx.execute<{
        id: string;
        revision: string;
      }>(sql`SELECT r.id,r.published_revision_id AS revision FROM app.applications a
   JOIN app.roadmaps r ON r.id=${roadmap} JOIN app.roadmap_revisions v ON v.id=r.published_revision_id WHERE a.id=${application} AND a.user_id=${user}
   AND v.document->'cycleIds' @> jsonb_build_array(a.cycle_id::text) AND r.state<>'archived' FOR SHARE OF r`)
    ).rows;
    if (!match)
      throw new HTTPException(404, {
        message: 'No published roadmap is available for this application.',
      });
    await tx.execute(
      sql`INSERT INTO app.application_roadmaps(application_id,roadmap_id,revision_id) VALUES(${application},${roadmap},${match.revision}) ON CONFLICT DO NOTHING`,
    );
    const [current] = (
      await tx.execute<{ roadmapId: string }>(
        sql`SELECT roadmap_id AS "roadmapId" FROM app.application_roadmaps WHERE application_id=${application}`,
      )
    ).rows;
    if (current.roadmapId !== roadmap)
      throw new HTTPException(409, {
        message: 'This application already uses another roadmap.',
      });
    return { applicationId: application };
  });
}
export async function readJourney(
  user: string,
  application: string,
  selectedStep?: string,
) {
  const row = await getJourney(user, application),
    progress = await getProgress(application),
    active = (await currentAccess(user, 'application_roadmaps')).active;
  const stageData = row.document.stages.map((stage) => ({
    ...stage,
    steps: stage.steps.map((step) => {
      const state = applicability(
          [...stage.conditions, ...step.conditions],
          row.answers,
        ),
        saved = progress.find((p) => p.stepId === step.id);
      const fields =
        active && selectedStep === step.id
          ? step
          : { id: step.id, title: step.title, required: step.required };
      return {
        ...fields,
        applicability: state,
        progress: saved ?? {
          stepId: step.id,
          title: step.title,
          status: 'pending',
          note: '',
        },
      };
    }),
  }));
  const selected = row.document.stages
    .flatMap((s) => s.steps)
    .find((s) => s.id === selectedStep);
  if (selectedStep && !selected)
    throw new HTTPException(404, { message: 'Step not found.' });
  const document = active
    ? {
        ...row.document,
        sources: selected
          ? row.document.sources.filter((s) =>
              selected.sourceIds.includes(s.id),
            )
          : [],
        stages: stageData,
      }
    : {
        title: row.document.title,
        locale: row.document.locale,
        summary: row.document.summary,
        stages: stageData.map((s) => ({
          id: s.id,
          title: s.title,
          steps: s.steps.map((step) => ({
            id: step.id,
            title: step.title,
            applicability: step.applicability,
            progress: step.progress,
          })),
        })),
      };
  return {
    ...(active
      ? resumeStep(row.document, row.answers, progress)
      : { resumeStepId: null, needsDetails: false }),
    applicationId: application,
    roadmapId: row.roadmapId,
    revisionId: row.revisionId,
    latestRevisionId: row.latestRevisionId,
    latestRevision: row.latestRevision,
    archived: row.archived,
    version: row.version,
    answers: row.answers,
    active,
    document,
    sourceWarnings: active
      ? await sourceWarnings(row.roadmapId, row.document)
      : [],
    retiredProgress: progress.filter(
      (p) =>
        !row.document.stages.some((s) =>
          s.steps.some((step) => step.id === p.stepId),
        ),
    ),
  };
}
async function bump(tx: Tx, row: JourneyRow, version: number) {
  const result = await tx.execute(
    sql`UPDATE app.application_roadmaps SET version=version+1,updated_at=now() WHERE application_id=${row.applicationId} AND revision_id=${row.revisionId} AND version=${version} RETURNING application_id`,
  );
  if (!result.rows.length)
    throw new HTTPException(409, {
      message: 'Your roadmap changed. Reload before saving.',
    });
}
export async function saveProgress(
  user: string,
  application: string,
  stepId: string,
  value: {
    version: number;
    status: 'pending' | 'complete' | 'skipped';
    note: string;
  },
) {
  await requireFeature(user, 'application_roadmaps');
  const row = await getJourney(user, application),
    progress = await getProgress(application);
  const stage = row.document.stages.find((s) =>
      s.steps.some((step) => step.id === stepId),
    ),
    step = stage?.steps.find((step) => step.id === stepId);
  if (!stage || !step)
    throw new HTTPException(404, {
      message: 'Step not found in your roadmap revision.',
    });
  const state = applicability(
    [...stage.conditions, ...step.conditions],
    row.answers,
  );
  if (value.status === 'skipped' && step.required && state !== 'not_applicable')
    throw new HTTPException(400, {
      message: 'Required applicable steps cannot be skipped.',
    });
  if (value.status === 'complete') {
    if (state !== 'required')
      throw new HTTPException(400, {
        message:
          'Confirm the applicability details before completing this step.',
      });
    const blocked = step.dependsOn.some((id) => {
      const parentStage = row.document.stages.find((s) =>
          s.steps.some((p) => p.id === id),
        ),
        parent = parentStage?.steps.find((p) => p.id === id);
      if (!parent || !parentStage) return true;
      return (
        applicability(
          [...parentStage.conditions, ...parent.conditions],
          row.answers,
        ) !== 'not_applicable' &&
        !progress.some(
          (p) =>
            p.stepId === id &&
            (p.status === 'complete' ||
              (!parent.required && p.status === 'skipped')),
        )
      );
    });
    if (blocked)
      throw new HTTPException(409, {
        message: 'Complete the prerequisite steps first.',
      });
  }
  await db.transaction(async (tx) => {
    await bump(tx, row, value.version);
    await tx.execute(sql`INSERT INTO app.roadmap_progress(application_id,step_id,title,status,note) VALUES(${application},${stepId},${step.title},${value.status},${value.note})
 ON CONFLICT(application_id,step_id) DO UPDATE SET title=excluded.title,status=excluded.status,note=excluded.note,updated_at=now()`);
    if (value.status === 'pending') {
      const affected = descendants(row.document, stepId);
      if (affected.length)
        await tx.execute(
          sql`UPDATE app.roadmap_progress SET status='pending',updated_at=now() WHERE application_id=${application} AND step_id IN (SELECT jsonb_array_elements_text(${JSON.stringify(affected)}::jsonb)::uuid)`,
        );
    }
  });
  return { saved: true };
}
export async function saveAnswers(
  user: string,
  application: string,
  value: { version: number; answers: Answers },
) {
  await requireFeature(user, 'application_roadmaps');
  const row = await getJourney(user, application);
  await db.transaction(async (tx) => {
    await bump(tx, row, value.version);
    await tx.execute(
      sql`UPDATE app.application_roadmaps SET answers=${JSON.stringify(value.answers)}::jsonb WHERE application_id=${application}`,
    );
    // Applicability and prerequisites can change when answers change. Keep notes, recheck completion.
    await tx.execute(
      sql`UPDATE app.roadmap_progress SET status='pending',updated_at=now() WHERE application_id=${application}`,
    );
  });
  return { saved: true };
}
export async function adoptRevision(
  user: string,
  application: string,
  version: number,
  revision: string,
) {
  await requireFeature(user, 'application_roadmaps');
  const row = await getJourney(user, application);
  await db.transaction(async (tx) => {
    const [next] = (
      await tx.execute<{ document: RoadmapDocument }>(
        sql`SELECT v.document FROM app.roadmap_revisions v JOIN app.roadmaps r ON r.published_revision_id=v.id JOIN app.applications a ON a.id=${application} AND a.user_id=${user} WHERE v.id=${revision} AND r.id=${row.roadmapId} AND r.state<>'archived' AND v.document->'cycleIds' @> jsonb_build_array(a.cycle_id::text) FOR SHARE OF r`,
      )
    ).rows;
    if (!next)
      throw new HTTPException(409, {
        message: 'The selected update is no longer available.',
      });
    await bump(tx, row, version);
    await tx.execute(
      sql`UPDATE app.application_roadmaps SET revision_id=${revision} WHERE application_id=${application}`,
    );
    const changes = revisionChanges(row.document, next.document);
    for (const stage of next.document.stages)
      for (const step of stage.steps)
        if (changes.changed.includes(step.id))
          await tx.execute(
            sql`UPDATE app.roadmap_progress SET status='pending',title=${step.title},updated_at=now() WHERE application_id=${application} AND step_id=${step.id}`,
          );
  });
  return { saved: true };
}
