import { validateGuideMedia } from '../teaching-media/scope.ts';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { currentAccess } from '../billing/access.ts';
import { paginate, type PageQuery } from '../../routes/pagination.ts';
type GuideInput = {
    slug: string;
    locale: string;
    cycleId?: string | null;
    title: string;
    level: 'free' | 'premium';
    sources: string[];
    steps: {
        title: string;
        instructions: string;
        field?: string;
        example?: string;
        url?: string;
        media?: {mediaId:string;alt:string;caption:string;annotations:unknown[]}[];
    }[];
};
export async function listGuides(locale: string, query: PageQuery) {
    return paginate(sql `SELECT g.slug,g.access_level AS level,r.title,r.locale FROM app.guides g
    JOIN LATERAL (SELECT title,locale FROM app.guide_revisions WHERE guide_id=g.id
      AND state='published' AND locale IN (${locale},'en') ORDER BY (locale=${locale}) DESC LIMIT 1) r ON true
    WHERE NOT g.archived`, query, sql`level, title, slug`);
}
export async function readGuide(slug: string, locale: string, userId?: string) {
    const [guide] = (await db.execute<{
        id: string;
        title: string;
        locale: string;
        level: string;
        sources: string[];
    }>(sql `
    SELECT r.id,r.title,r.locale,g.access_level AS level,r.source_urls AS sources FROM app.guides g
    JOIN app.guide_revisions r ON g.id=r.guide_id
    WHERE g.slug=${slug} AND NOT g.archived AND r.state='published' AND r.locale IN (${locale},'en')
    ORDER BY (r.locale=${locale}) DESC LIMIT 1`)).rows;
    if (!guide)
        throw new HTTPException(404, { message: 'Guide not found.' });
    const locked = guide.level === 'premium' && (!userId || !(await currentAccess(userId, 'premium_guides')).active);
    const steps = locked ? [] : (await db.execute(sql `SELECT step_key AS key,title,instructions,field_label AS field,example_answer AS example,action_url AS url,media
    FROM app.guide_steps WHERE revision_id=${guide.id} ORDER BY position`)).rows;
    return { ...guide, steps, locked };
}
export async function publishGuide(data: GuideInput, actor?: string, seedOnly = false) {
    return db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${'guide:' + data.slug},24))`);
        await validateGuideMedia(data,tx);
        const [guide] = (await tx.execute<{
            id: string;
            access_level: string;
        }>(sql `
      INSERT INTO app.guides (slug,kind,access_level) VALUES (${data.slug},'general',${data.level})
      ON CONFLICT(slug) DO UPDATE SET slug=excluded.slug RETURNING id,access_level`)).rows;
        await tx.execute(sql `UPDATE app.guides SET archived=false,cycle_id=${data.cycleId ?? null} WHERE id=${guide.id}`);
        if (guide.access_level !== data.level)
            throw new HTTPException(409, { message: 'Use a new slug to change the guide access level.' });
        if (seedOnly && (await tx.execute(sql `SELECT 1 FROM app.guide_revisions WHERE guide_id=${guide.id} AND locale=${data.locale}`)).rows.length)
            return;
        await tx.execute(sql `UPDATE app.guide_revisions SET state='archived' WHERE guide_id=${guide.id} AND locale=${data.locale} AND state='published'`);
        const [revision] = (await tx.execute<{
            id: string;
        }>(sql `INSERT INTO app.guide_revisions (guide_id,locale,revision,title,source_urls,state,verified_at)
      SELECT ${guide.id},${data.locale},COALESCE(max(revision),0)+1,${data.title},ARRAY[${sql.join(data.sources.map((url) => sql `${url}`), sql `, `)}]::text[],
      'published',now() FROM app.guide_revisions WHERE guide_id=${guide.id} AND locale=${data.locale} RETURNING id`)).rows;
        for (const [index, step] of data.steps.entries())
            await tx.execute(sql `INSERT INTO app.guide_steps
      (revision_id,step_key,position,title,instructions,field_label,example_answer,action_url,media)
      VALUES (${revision.id},${`step-${index + 1}`},${index + 1},${step.title},${step.instructions},${step.field ?? null},${step.example ?? null},${step.url ?? null},${JSON.stringify(step.media??[])}::jsonb)`);
        await tx.execute(sql `DELETE FROM app.content_drafts WHERE kind='guide' AND slug=${data.slug} AND locale=${data.locale}`);
        if (actor)
            await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id)
      VALUES (${actor},'guide.published','guide',${guide.id})`);
        return revision.id;
    });
}
