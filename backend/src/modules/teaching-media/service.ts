import { randomUUID, createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import {
  privateBucket,
  uploadUrl,
  readBlob,
  sealBlob,
  sealedBlobMatches,
  removeBlob,
  downloadUrl,
  type StorageProvider,
} from '../../integrations/storage.ts';
import { malwareScan } from '../uploads/service.ts';
import { requireFeature } from '../billing/access.ts';
import { getJourney, getRoadmap, revisionDocument } from '../roadmaps/repository.ts';
import type { RoadmapDocument } from '../roadmaps/schemas.ts';
import { youtubeId, youtubeEmbed } from '../../integrations/youtube.ts';
import { readGuide } from '../guides/service.ts';
import { listPage, type ListQuery } from '../../routes/list.ts';
import { assertScope, lockScope, referenced, scopeWhere, type MediaScope } from './scope.ts';
export type Media = {
  id: string;
  roadmapId: string | null;
  guideSlug: string | null;
  guideLocale: string | null;
  sourceKind: string;
  youtubeId: string | null;
  title: string;
  mime: string;
  provider: StorageProvider | null;
  bucket: string | null;
  key: string | null;
  size: number;
  status: string;
  transcript: string;
  error: string | null;
  expiresAt: Date | null;
};
function blobAddress(row:Media) {if(row.sourceKind!=='upload'||!row.provider||!row.bucket||!row.key)throw new HTTPException(400,{message:'This media is not an uploaded file.'});return {provider:row.provider,bucket:row.bucket,key:row.key};}
async function mediaRow(id: string, executor: Pick<typeof db, 'execute'> = db) {
  const [row] = (
    await executor.execute<Media>(
      sql`SELECT id,roadmap_id AS "roadmapId",guide_slug AS "guideSlug",guide_locale AS "guideLocale",source_kind AS "sourceKind",youtube_id AS "youtubeId",title,mime,provider,bucket,object_key AS key,size_bytes AS size,status,transcript,error,expires_at AS "expiresAt" FROM app.roadmap_media WHERE id=${id} AND status<>'deleted'`,
    )
  ).rows;
  if (!row) throw new HTTPException(404, { message: 'Media not found.' });
  return row;
}
export async function readMedia(roadmap: MediaScope, id: string) {
  const row = await mediaRow(id);
  assertScope(row, roadmap);
  const { title, mime, size, status, transcript, error } = row;
  return {
    id,
    title,
    mime,
    size,
    status,
    transcript,
    error,
    sourceKind: row.sourceKind,
    url: row.youtubeId ? 'https://www.youtube.com/watch?v=' + row.youtubeId : null,
  };
}
export async function updateMedia(
  scope: MediaScope,
  id: string,
  value: { title: string; transcript: string; url?: string },
  actor: string,
) {
  await db.transaction(async (tx) => {
    const draft = await lockScope(scope, tx),
      row = await mediaRow(id, tx);
    assertScope(row, scope);
    if (await referenced(scope, id, tx, true))
      throw new HTTPException(409, {
        message: 'Add a replacement to change published teaching media.',
      });
    const video = value.url ? youtubeId(value.url) : row.youtubeId;
    if (value.url && row.sourceKind !== 'youtube')
      throw new HTTPException(400, { message: 'Only YouTube media accepts a video link.' });
    await tx.execute(
      sql`UPDATE app.roadmap_media SET title=${value.title},transcript=${value.transcript},youtube_id=${video} WHERE id=${id}`,
    );
    if (draft) {
      let used = false;
      for (const stage of draft.stages)
        for (const step of stage.steps)
          if (step.media.some((m) => m.mediaId === id)) {
            step.reviewed = false;
            used = true;
          }
      if (used)
        await tx.execute(
          sql`UPDATE app.roadmaps SET draft=${JSON.stringify(draft)}::jsonb,state=CASE WHEN state='archived' THEN 'archived' ELSE 'draft' END,version=version+1,updated_at=now() WHERE id=${scope as string}`,
        );
    }
    await tx.execute(
      sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'teaching.media.edited','media',${id})`,
    );
  });
  return { saved: true };
}
export async function beginMedia(
  roadmap: MediaScope,
  owner: string,
  value: { title: string; mime: string; size: number; transcript: string },
) {
  await db.transaction((tx) => lockScope(roadmap, tx));
  const address = {
      ...privateBucket(),
      key: 'staging/roadmaps/' + randomUUID(),
    },
    id = randomUUID();
  const url = await uploadUrl(address, value.mime);
  await db.execute(sql`INSERT INTO app.roadmap_media(id,roadmap_id,title,mime,provider,bucket,object_key,size_bytes,transcript,uploaded_by,expires_at,guide_slug,guide_locale)
 VALUES(${id},${typeof roadmap === 'string' ? roadmap : null},${value.title},${value.mime},${address.provider},${address.bucket},${address.key},${value.size},${value.transcript},${owner},now()+interval '1 day',${typeof roadmap === 'string' ? null : roadmap.slug},${typeof roadmap === 'string' ? null : roadmap.locale})`);
  return {
    id,
    url,
    headers: { 'Content-Type': value.mime, 'If-None-Match': '*' },
  };
}
export async function finalizeMedia(roadmap: MediaScope, id: string) {
  const row = await mediaRow(id);
  assertScope(row, roadmap);
  if (row.expiresAt && row.expiresAt < new Date())
    throw new HTTPException(404, { message: 'Upload expired.' });
  if (row.status === 'ready' || (row.status === 'scanning' && !row.error))
    return { id, status: row.status };
  if (row.status === 'rejected')
    throw new HTTPException(400, {
      message: 'This file was rejected. Upload a replacement.',
    });
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`UPDATE app.roadmap_media SET status='scanning',error=NULL WHERE id=${id} AND status='pending'`,
    );
    await tx.execute(
      sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('roadmap_media',${'roadmap-media:' + id},${JSON.stringify({ mediaId: id })}::jsonb) ON CONFLICT(idempotency_key) DO UPDATE SET attempts=0,run_at=now(),last_error=NULL WHERE app.outbox_jobs.completed_at IS NULL AND (app.outbox_jobs.lease_expires_at IS NULL OR app.outbox_jobs.lease_expires_at<now())`,
    );
  });
  return { id, status: 'scanning' };
}
export function mediaSignature(bytes: Buffer, mime: string) {
  if (mime === 'image/png')
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === 'image/jpeg') return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  if (mime === 'application/pdf') return bytes.subarray(0, 5).toString() === '%PDF-';
  if (mime === 'video/mp4') return bytes.subarray(4, 8).toString() === 'ftyp';
  return mime === 'video/webm' && bytes.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163]));
}
export async function processMedia(id: string, sourceId?: string) {
  const row = await mediaRow(id);
  if (row.sourceKind === 'youtube' || row.status === 'ready' || row.status === 'rejected') return;
  try {
    const source = sourceId ? await mediaRow(sourceId) : row;
    if (
      sourceId &&
      (source.status !== 'ready' || source.mime !== row.mime || source.size !== row.size)
    )
      throw new HTTPException(400, { message: 'Copy source unavailable.' });
    const bytes = await readBlob(blobAddress(source), row.size, 104857600);
    if (!mediaSignature(bytes, row.mime))
      throw new HTTPException(400, {
        message: 'File type verification failed.',
      });
    const clean = await malwareScan(bytes, 60000);
    if (!clean) throw new Error('File scanner is not configured.');
    const digest = createHash('sha256').update(bytes).digest('hex');
    const sealed = {
      ...row,
      key: 'private/roadmaps/' + id,
    };
    try {
      await sealBlob(blobAddress(sealed), row.mime, bytes, digest);
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })?.$metadata
        ?.httpStatusCode;
      if (status !== 412) throw error;
      if (!(await sealedBlobMatches(blobAddress(sealed), row.size, digest)))
        throw new HTTPException(400, {
          message: 'Stored media does not match the scanned upload.',
        });
    }
    await db.execute(
      sql`UPDATE app.roadmap_media SET object_key=${sealed.key},status='ready',sha256=${digest},expires_at=now()+interval '30 days',error=NULL WHERE id=${id} AND status='scanning'`,
    );
    await removeBlob(blobAddress(row)).catch(() => undefined);
  } catch (error) {
    const rejected = error instanceof HTTPException && error.status === 400;
    await db.execute(
      sql`UPDATE app.roadmap_media SET status=${rejected ? 'rejected' : 'scanning'},error=${rejected ? 'File type or safety check failed.' : 'Processing unavailable; check the scanner and retry the upload.'} WHERE id=${id} AND status='scanning'`,
    );
    if (!rejected) throw error;
  }
}
export async function mediaPlayback(
  id: string,
  user: string,
  application?: string,
  staff = false,
  revision?: string,
  scope?: MediaScope,
) {
  const row = await mediaRow(id);
  if (row.status !== 'ready')
    throw new HTTPException(409, {
      message: 'Media is still being processed.',
    });
  if (staff) {
    if (scope) assertScope(row, scope);
    else if (!row.roadmapId) throw new HTTPException(404, { message: 'Media not found.' });
  }
  if (!staff) {
    await requireFeature(user, 'application_roadmaps');
    if (!application) throw new HTTPException(404, { message: 'Application required.' });
    const journey = await getJourney(user, application);
    if (
      revision &&
      revision !== journey.revisionId &&
      (revision !== journey.latestRevisionId || journey.archived)
    )
      throw new HTTPException(404, {
        message: 'Revision is not available for this application.',
      });
    const document =
      revision && revision !== journey.revisionId
        ? (await revisionDocument(journey.roadmapId, revision)).document
        : journey.document;
    if (
      journey.roadmapId !== row.roadmapId ||
      !document.stages.some((s) => s.steps.some((step) => step.media.some((m) => m.mediaId === id)))
    )
      throw new HTTPException(404, {
        message: 'Media is not part of your roadmap.',
      });
  }
  return {
    url:
      row.sourceKind === 'youtube'
        ? youtubeEmbed(row.youtubeId!)
        : await downloadUrl(blobAddress(row), row.mime, true),
    sourceKind: row.sourceKind,
    youtubeId: row.youtubeId,
    mime: row.mime,
    transcript: row.transcript,
    expiresIn: 300,
  };
}
export async function deleteMedia(roadmap: MediaScope, id: string) {
  const row = await mediaRow(id);
  assertScope(row, roadmap);
  await db.transaction(async (tx) => {
    await lockScope(roadmap, tx);
    if (await referenced(roadmap, id, tx))
      throw new HTTPException(409, {
        message: 'This media is referenced by a draft or published revision.',
      });
    if (
      (
        await tx.execute(
          sql`SELECT id FROM app.outbox_jobs WHERE kind='roadmap_media' AND payload->>'sourceId'=${id} AND completed_at IS NULL AND attempts<5 LIMIT 1`,
        )
      ).rows.length
    )
      throw new HTTPException(409, {
        message: 'Wait for copies of this media to finish.',
      });
    const jobs = (
      await tx.execute<{ id: string; running: boolean }>(
        sql`SELECT id,COALESCE(lease_expires_at>now() AND completed_at IS NULL,false) AS running FROM app.outbox_jobs WHERE kind='roadmap_media' AND payload->>'mediaId'=${id} FOR UPDATE`,
      )
    ).rows;
    if (jobs.some((job) => job.running))
      throw new HTTPException(409, {
        message: 'Wait for active media processing to finish.',
      });
    for (const job of jobs)
      await tx.execute(
        sql`UPDATE app.outbox_jobs SET completed_at=COALESCE(completed_at,now()),lease_expires_at=NULL WHERE id=${job.id}`,
      );
    await tx.execute(
      sql`UPDATE app.roadmap_media SET status='deleted',expires_at=now() WHERE id=${id}`,
    );
  });
  return { deleted: true };
}
export async function cleanupRoadmapMedia() {
  const rows = (
    await db.execute<Media>(
      sql`SELECT id,roadmap_id AS "roadmapId",guide_slug AS "guideSlug",guide_locale AS "guideLocale",source_kind AS "sourceKind",provider,bucket,object_key AS key FROM app.roadmap_media WHERE expires_at<now() AND status<>'scanning' ORDER BY expires_at LIMIT 20`,
    )
  ).rows;
  for (const row of rows) {
    const scope: MediaScope = row.roadmapId ?? { slug: row.guideSlug!, locale: row.guideLocale! };
    const removable = await db.transaction(async (tx) => {
      if (row.roadmapId)
        await tx.execute(sql`SELECT id FROM app.roadmaps WHERE id=${row.roadmapId} FOR UPDATE`);
      else
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtextextended(${'guide:' + row.guideSlug},24))`,
        );
      if (await referenced(scope, row.id, tx)) return false;
      if (
        (
          await tx.execute(
            sql`SELECT id FROM app.outbox_jobs WHERE kind='roadmap_media' AND payload->>'sourceId'=${row.id} AND completed_at IS NULL AND attempts<5 LIMIT 1`,
          )
        ).rows.length
      )
        return false;
      return (
        (
          await tx.execute(
            sql`UPDATE app.roadmap_media SET status='deleted' WHERE id=${row.id} AND expires_at<now() AND status<>'scanning' RETURNING id`,
          )
        ).rows.length > 0
      );
    });
    if (removable) {
      if (row.sourceKind === 'upload') {
        await removeBlob(blobAddress(row));
        const canonicalKey = 'private/roadmaps/' + row.id;
        if (row.key !== canonicalKey) await removeBlob(blobAddress({ ...row, key: canonicalKey }));
      }
      await db.execute(
        sql`UPDATE app.roadmap_media SET expires_at=NULL WHERE id=${row.id} AND status='deleted'`,
      );
    }
  }
}
export async function addYoutube(
  scope: MediaScope,
  owner: string,
  value: { title: string; url: string; transcript: string },
) {
  const video = youtubeId(value.url),
    id = randomUUID();
  await db.transaction(async (tx) => {
    await lockScope(scope, tx);
    await tx.execute(
      sql`INSERT INTO app.roadmap_media(id,roadmap_id,guide_slug,guide_locale,title,mime,source_kind,youtube_id,size_bytes,status,transcript,uploaded_by,expires_at) VALUES(${id},${typeof scope === 'string' ? scope : null},${typeof scope === 'string' ? null : scope.slug},${typeof scope === 'string' ? null : scope.locale},${value.title},'video/youtube','youtube',${video},0,'ready',${value.transcript},${owner},now()+interval '30 days')`,
    );
    await tx.execute(
      sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${owner},'teaching.youtube.created','media',${id})`,
    );
  });
  return { id, status: 'ready' };
}
export function listMedia(scope: MediaScope, query: ListQuery) {
  return listPage(
    sql`SELECT id,title,mime,source_kind AS "sourceKind",status,created_at AS "createdAt" FROM app.roadmap_media WHERE ${scopeWhere(scope)} AND status<>'deleted'`,
    query,
    ['title', 'mime', 'sourceKind', 'status', 'createdAt'],
    ['title', 'mime', 'sourceKind'],
    'status',
  );
}
export async function guidePlayback(
  scope: { slug: string; locale: string },
  id: string,
  user?: string,
) {
  const guide = await readGuide(scope.slug, scope.locale, user),
    row = await mediaRow(id);
  assertScope(row, { slug: scope.slug, locale: guide.locale });
  if (guide.locked) throw new HTTPException(403, { message: 'Premium access is required.' });
  if (
    row.status !== 'ready' ||
    !guide.steps.some(
      (s) => Array.isArray(s.media) && s.media.some((m: { mediaId: string }) => m.mediaId === id),
    )
  )
    throw new HTTPException(404, { message: 'Media is not part of this guide.' });
  return {
    url:
      row.sourceKind === 'youtube'
        ? youtubeEmbed(row.youtubeId!)
        : await downloadUrl(blobAddress(row), row.mime, true),
    mime: row.mime,
    sourceKind: row.sourceKind,
    youtubeId: row.youtubeId,
    transcript: row.transcript,
    expiresIn: 300,
  };
}
