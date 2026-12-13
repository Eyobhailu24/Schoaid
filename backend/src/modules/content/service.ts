import { validateGuideMedia } from '../teaching-media/scope.ts';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import type { z } from 'zod';
import { db } from '../../db/client.ts';
import type { contentDraft } from './schemas.ts';
export async function deleteContent(kind: 'help' | 'guide', slug: string, locale: string, actor: string) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${kind + ':' + slug},24))`);
        if (kind === 'help') {
            if ((await tx.execute(sql `SELECT 1 FROM app.help_article_revisions r JOIN app.help_articles a ON a.id=r.article_id WHERE a.slug=${slug} AND r.locale=${locale} AND r.state='published'`)).rows.length)
                throw new HTTPException(409, { message: 'Archive published content before deleting it.' });
            await tx.execute(sql `DELETE FROM app.help_article_revisions WHERE article_id=(SELECT id FROM app.help_articles WHERE slug=${slug}) AND locale=${locale}`);
            await tx.execute(sql `DELETE FROM app.help_articles a WHERE slug=${slug} AND NOT EXISTS(SELECT 1 FROM app.help_article_revisions WHERE article_id=a.id)`);
        }
        else {
            const [guide] = (await tx.execute<{
                id: string;
                archived: boolean;
            }>(sql `SELECT id,archived FROM app.guides WHERE slug=${slug} FOR UPDATE`)).rows;
            if (guide) {
                if (!guide.archived && (await tx.execute(sql `SELECT 1 FROM app.guide_revisions WHERE guide_id=${guide.id} AND locale=${locale} AND state='published'`)).rows.length)
                    throw new HTTPException(409, { message: 'Archive published content before deleting it.' });
                if ((await tx.execute(sql `SELECT 1 FROM app.applications a JOIN app.guide_revisions r ON r.id=a.guide_revision_id WHERE r.guide_id=${guide.id} AND r.locale=${locale} LIMIT 1`)).rows.length)
                    throw new HTTPException(409, { message: 'Applications reference this guide. Keep it archived to preserve their history.' });
                await tx.execute(sql `DELETE FROM app.guide_revisions WHERE guide_id=${guide.id} AND locale=${locale}`);
                await tx.execute(sql `DELETE FROM app.guides g WHERE id=${guide.id} AND NOT EXISTS(SELECT 1 FROM app.guide_revisions WHERE guide_id=g.id)`);
            }
        }
        await tx.execute(sql `DELETE FROM app.content_drafts WHERE kind=${kind} AND slug=${slug} AND locale=${locale}`);
        if(kind==='guide')await tx.execute(sql`UPDATE app.roadmap_media SET status='deleted',expires_at=now() WHERE guide_slug=${slug} AND guide_locale=${locale} AND status<>'scanning'`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'content.deleted',${kind},${slug + ':' + locale})`);
    });
}
export async function contentCatalog() {
    return (await db.execute(sql `
  SELECT 'help' AS kind,a.slug,r.locale,r.title,r.state,r.revision
    FROM app.help_articles a JOIN app.help_article_revisions r ON r.article_id=a.id
  UNION ALL SELECT 'guide',g.slug,r.locale,r.title,CASE WHEN g.archived THEN 'archived' ELSE r.state END,r.revision
    FROM app.guides g JOIN app.guide_revisions r ON r.guide_id=g.id
  UNION ALL SELECT kind,slug,locale,input->>'title','draft',0 FROM app.content_drafts
  ORDER BY kind,slug,locale,revision DESC LIMIT 300
 `)).rows;
}
export async function readContent(kind: 'help' | 'guide', slug: string, locale: string, revision?: number) {
    const [draft] = (await db.execute<{
        input: Record<string, unknown>;
    }>(sql `SELECT input FROM app.content_drafts WHERE kind=${kind} AND slug=${slug} AND locale=${locale}`)).rows;
    if (draft && !revision){
        const cycleId=draft.input.cycleId;
        const [cycle]=kind==='guide'&&typeof cycleId==='string'?(await db.execute<{title:string}>(sql`SELECT t.title||' · '||c.cycle_key AS title FROM app.scholarship_cycles c JOIN app.cycle_translations t ON t.cycle_id=c.id AND t.locale='en' WHERE c.id=${cycleId}`)).rows:[];
        return { ...draft.input,cycleTitle:cycle?.title,state: 'draft' };
    }
    if (kind === 'help') {
        const [article] = (await db.execute(sql `SELECT a.slug,r.locale,r.title,r.answer,r.keywords,r.state,r.revision FROM app.help_articles a
   JOIN app.help_article_revisions r ON r.article_id=a.id WHERE a.slug=${slug} AND r.locale=${locale}
   AND (${revision ?? null}::int IS NULL OR r.revision=${revision ?? null}) ORDER BY r.revision DESC LIMIT 1`)).rows;
        if (!article)
            throw new HTTPException(404, { message: 'Article not found.' });
        return article;
    }
    const [guide] = (await db.execute<{
        id: string;
    }>(sql `SELECT r.id,g.slug,g.access_level AS level,g.cycle_id AS "cycleId",
   (SELECT t.title||' · '||c.cycle_key FROM app.scholarship_cycles c JOIN app.cycle_translations t ON t.cycle_id=c.id AND t.locale='en' WHERE c.id=g.cycle_id) AS "cycleTitle",r.locale,r.title,
   r.source_urls AS sources,CASE WHEN g.archived THEN 'archived' ELSE r.state END AS state,r.revision
   FROM app.guides g JOIN app.guide_revisions r ON r.guide_id=g.id WHERE g.slug=${slug} AND r.locale=${locale}
   AND (${revision ?? null}::int IS NULL OR r.revision=${revision ?? null}) ORDER BY r.revision DESC LIMIT 1`)).rows;
    if (!guide)
        throw new HTTPException(404, { message: 'Guide not found.' });
    const { rows: steps } = await db.execute(sql `SELECT title,instructions,field_label AS field,example_answer AS example,action_url AS url,media
  FROM app.guide_steps WHERE revision_id=${guide.id} ORDER BY position`);
    return { ...guide, steps: steps.map(step => Object.fromEntries(Object.entries(step).filter(([, v]) => v !== null))) };
}
export async function saveContentDraft(data: z.infer<typeof contentDraft>, actor: string) {
    const { kind, content } = data;
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${kind + ':' + content.slug},24))`);
        if(kind==='guide')await validateGuideMedia(content,tx);
        if(kind==='guide'&&content.cycleId&&!(await tx.execute(sql`SELECT 1 FROM app.scholarship_cycles WHERE id=${content.cycleId}`)).rows.length)
            throw new HTTPException(400,{message:'Choose an existing scholarship.'});
        await tx.execute(sql `INSERT INTO app.content_drafts(kind,slug,locale,input,actor_id)
   VALUES(${kind},${content.slug},${content.locale},${JSON.stringify(content)}::jsonb,${actor})
   ON CONFLICT(kind,slug,locale) DO UPDATE SET input=excluded.input,actor_id=excluded.actor_id,updated_at=now()`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'content.draft_saved',${kind},${content.slug})`);
    });
}
export async function archiveContent(kind: 'help' | 'guide', slug: string, locale: string, actor: string) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${kind + ':' + slug},24))`);
        if (kind === 'help')
            await tx.execute(sql `UPDATE app.help_article_revisions SET state='archived' WHERE article_id=(SELECT id FROM app.help_articles WHERE slug=${slug}) AND locale=${locale} AND state='published'`);
        else
            await tx.execute(sql `UPDATE app.guides SET archived=true WHERE slug=${slug}`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'content.archived',${kind},${slug})`);
    });
}
