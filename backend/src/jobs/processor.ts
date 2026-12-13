import {processMedia,cleanupRoadmapMedia} from '../modules/roadmaps/media-service.ts';
import {processCoverage} from '../modules/roadmaps/templates.ts';
import {checkRoadmapSources,draftRoadmap,scheduleRoadmapSources} from '../modules/roadmaps/jobs.ts';
import { safeJobError,trackedRun } from '../modules/automation/service.ts';
import { indexHelp } from '../modules/help/service.ts';
import { sql } from 'drizzle-orm';
import { db } from '../db/client.ts';
import { runDiscovery } from '../modules/discovery/service.ts';
import { readReceipt } from '../integrations/receipt-ocr.ts';
import { removeBlob, type StorageProvider } from '../integrations/storage.ts';
import { deliverEmail } from '../integrations/email.ts';
import { reconcileTelebirr } from '../modules/billing/service.ts';
import { telebirrDirectEnabled } from '../integrations/telebirr.ts';
import { reconcileStoreSubscriptions } from '../modules/store-billing/service.ts';

type Job = { id: string; kind: string; payload: Record<string, string>; attempts: number };

export async function consumeJobs(helpOnly=false) {
  const { rows } = await db.execute<Job>(sql`WITH batch AS (
    SELECT id FROM app.outbox_jobs WHERE completed_at IS NULL AND run_at<=now()
      AND (NOT ${helpOnly} OR kind='help_index')
      AND (lease_expires_at IS NULL OR lease_expires_at<now()) AND attempts<5
    ORDER BY run_at LIMIT 10 FOR UPDATE SKIP LOCKED
  ) UPDATE app.outbox_jobs j SET attempts=attempts+1,last_attempt_at=now(),lease_expires_at=now()+interval '10 minutes'
    FROM batch WHERE j.id=batch.id RETURNING j.id,j.kind,j.payload,j.attempts`);
  const leaseTimer=setInterval(()=>{
    for(const job of rows) void db.execute(sql`UPDATE app.outbox_jobs SET lease_expires_at=now()+interval '10 minutes' WHERE id=${job.id} AND completed_at IS NULL AND attempts=${job.attempts} AND lease_expires_at>now()`).catch(()=>undefined);
  },30000);
  try {
  for (const job of rows) {
    try {
      await trackedRun(job.kind,async()=>{
      if(job.kind==='roadmap_media'){await processMedia(job.payload.mediaId,job.payload.sourceId);
      } else if(job.kind==='roadmap_coverage'){await processCoverage(job.payload.actorId,job.id);
      } else if(job.kind==='roadmap_sources'){await checkRoadmapSources(job.payload.roadmapId,job.payload.sourceId,job.payload.url,job.id);
      } else if(job.kind==='roadmap_draft'){await draftRoadmap(job.payload.roadmapId,Number(job.payload.version),job.payload.actorId);
      } else if(job.kind==='discovery_scan'){
        if(!await runDiscovery(true)) throw new Error('A discovery run is already active.');
      } else if(job.kind==='help_index'){
        await indexHelp(job.payload.revisionId);
      } else if(job.kind==='payment_notice'){
        const [user]=(await db.execute<{email:string;locale:string}>(sql`SELECT u.email,COALESCE(p.locale,'en') AS locale FROM public."user" u
          LEFT JOIN app.student_profiles p ON p.user_id=u.id WHERE u.id=${job.payload.userId} AND u."emailVerified"`)).rows;
        if(user)await deliverEmail(user.email,user.locale==='am'?'የክፍያ ሁኔታ':'Payment update',
          `Schoaid · ${job.payload.orderRef} · ${job.payload.status}
${new URL('/'+user.locale+'/billing',process.env.BETTER_AUTH_URL).href}`,job.id);
      } else if (job.kind === 'receipt_ocr') {
        const result = await readReceipt(job.payload.fileId).catch(() => ({ fields: null, reason: 'OCR unavailable; check this receipt manually' }));
        await db.execute(sql`UPDATE app.payment_proofs SET status='needs_review',review_reason=${result.reason},
          extracted_fields=${result.fields ? JSON.stringify(result.fields) : null}::jsonb
          WHERE id=${job.payload.proofId} AND status='auto_check'`);
      } else if (job.kind === 'deadline_update') {
        const [recipient] = (await db.execute<{ email: string; locale: string }>(sql`SELECT u.email,COALESCE(p.locale,'en') AS locale
          FROM public."user" u LEFT JOIN app.student_profiles p ON p.user_id=u.id
          JOIN app.notification_preferences n ON n.user_id=u.id AND n.channel='email' AND n.purpose='deadline_updates' AND n.enabled
          WHERE u.id=${job.payload.userId} AND u."emailVerified"`)).rows;
        if (recipient) {
          const link = new URL(`/${recipient.locale}/scholarships/${job.payload.cycleId}`,process.env.BETTER_AUTH_URL || 'http://localhost:3000');
          await deliverEmail(recipient.email,recipient.locale === 'am' ? 'የማመልከቻ ቀን ተቀይሯል' : 'Scholarship deadline updated',
            `${recipient.locale === 'am' ? 'አዲሱን ቀን ይመልከቱ።' : 'Check the updated deadline.'}\n${link.href}`,job.id);
        }
      } else {
        throw new Error('Unknown job type.');
      }
      },job.id);
      await db.execute(sql`UPDATE app.outbox_jobs SET completed_at=now(),lease_expires_at=NULL,last_error=NULL WHERE id=${job.id}`);
    } catch (error) {
      console.error('Background job failed',job.kind,error instanceof Error ? error.name : 'Error');
      await db.execute(sql`UPDATE app.outbox_jobs SET lease_expires_at=NULL,last_error=${safeJobError(error)},run_at=now()+make_interval(mins=>${Math.pow(2,job.attempts)})
        WHERE id=${job.id}`);
    }
  }
  } finally {clearInterval(leaseTimer);}
  return rows.length;
}

export async function cleanup() {
  await scheduleRoadmapSources();
  await cleanupRoadmapMedia();
  await db.execute(sql`UPDATE app.files SET status='pending' WHERE status='scanning' AND expires_at<now()`);
  await db.execute(sql`UPDATE app.payment_orders SET status='expired' WHERE status='pending' AND expires_at<now()-interval '1 day'`);
  const { rows } = await db.execute<{ id: string; provider: StorageProvider; bucket: string; key: string }>(sql`
    SELECT id,storage_provider AS provider,bucket,object_key AS key FROM app.files
    WHERE expires_at<now() AND status<>'deleted' ORDER BY expires_at LIMIT 50`);
  for (const file of rows) {
    try {
      await removeBlob(file);
      await db.execute(sql`UPDATE app.files SET status='deleted' WHERE id=${file.id} AND expires_at<now()`);
    } catch { console.error('Expired upload could not be removed',file.id); }
  }
  await db.execute(sql`DELETE FROM app.telegram_flows WHERE expires_at<now()`);
  await db.execute(sql`DELETE FROM app.chat_limits WHERE expires_at<now()-interval '1 day'`);
}

export async function reconcileRecent() {
  await reconcileStoreSubscriptions();
  if (!telebirrDirectEnabled()) return;
  const { rows } = await db.execute<{ order_ref: string }>(sql`SELECT o.order_ref FROM app.payment_orders o
    JOIN app.payment_attempts a ON a.order_id=o.id AND a.channel='direct' AND a.status='pending'
    WHERE o.status='pending' AND o.created_at<now()-interval '3 minutes' AND o.expires_at>now()-interval '1 day' LIMIT 12`);
  for (const { order_ref } of rows) await reconcileTelebirr(order_ref).catch(() => undefined);
}

