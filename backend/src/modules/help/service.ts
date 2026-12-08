import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { createHmac } from 'node:crypto';
import { db } from '../../db/client.ts';
import { generateHelp } from '../../integrations/xkiro.ts';
import { knowledgeSettings } from '../knowledge/settings.ts';
type Article = {
    slug: string;
    title: string;
    answer: string;
    locale: string;
};
type Input = {
    slug: string;
    locale: string;
    title: string;
    answer: string;
    keywords: string;
};
const stopWords = new Set(['a', 'an', 'about', 'am', 'are', 'as', 'at', 'and', 'be', 'can', 'could', 'do', 'does', 'for', 'from', 'has', 'have', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'our', 'should', 'that', 'the', 'this', 'to', 'was', 'we', 'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your',
    'እንዴት', 'የት', 'ምን', 'ነው', 'አለ', 'እና', 'እፈልጋለሁ']);
export async function helpArticles(locale: string) {
    return (await db.execute<Article>(sql `
    SELECT a.slug,r.title,r.answer,r.locale FROM app.help_articles a JOIN app.help_article_revisions r ON a.id = r.article_id
    WHERE r.state = 'published' AND r.locale = ${locale} ORDER BY a.slug LIMIT 100
  `)).rows;
}
export async function publishHelp(input: Input, actor?: string, seedOnly = false) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(hashtextextended(${'help:' + input.slug},24))`);
        const article = (await tx.execute<{
            id: string;
        }>(sql `
      INSERT INTO app.help_articles (slug) VALUES (${input.slug}) ON CONFLICT(slug) DO UPDATE SET slug=excluded.slug RETURNING id
    `)).rows[0];
        if (seedOnly && (await tx.execute(sql `SELECT 1 FROM app.help_article_revisions WHERE article_id=${article.id} AND locale=${input.locale}`)).rows.length)
            return;
        await tx.execute(sql `UPDATE app.help_article_revisions SET state='archived' WHERE article_id=${article.id} AND locale=${input.locale} AND state='published'`);
        await tx.execute(sql `
      INSERT INTO app.help_article_revisions (article_id,locale,revision,title,answer,keywords,state,published_at)
      SELECT ${article.id},${input.locale},COALESCE(max(revision),0)+1,${input.title},${input.answer},${input.keywords},'published',now()
      FROM app.help_article_revisions WHERE article_id=${article.id} AND locale=${input.locale}
    `);
        await tx.execute(sql `DELETE FROM app.content_drafts WHERE kind='help' AND slug=${input.slug} AND locale=${input.locale}`);
        await tx.execute(sql `INSERT INTO app.outbox_jobs(kind,idempotency_key,payload)
      SELECT 'help_index','help-index:'||id,jsonb_build_object('revisionId',id::text)
      FROM app.help_article_revisions WHERE article_id=${article.id} AND locale=${input.locale} AND state='published' ON CONFLICT DO NOTHING`);
        if (actor)
            await tx.execute(sql `INSERT INTO app.audit_log (actor_user_id,action,target_type,target_id)
      VALUES (${actor},'help.published','help_article',${article.id})`);
    });
}
async function budget(key: string, limits: number, seconds: number) {
    const [bucket] = (await db.execute<{
        hits: number;
    }>(sql `
    INSERT INTO app.chat_limits (bucket_key,hits,expires_at) VALUES (${key},1,now()+make_interval(secs => ${seconds}))
    ON CONFLICT(bucket_key) DO UPDATE SET
      hits=CASE WHEN app.chat_limits.expires_at <= now() THEN 1 ELSE app.chat_limits.hits+1 END,
      expires_at=CASE WHEN app.chat_limits.expires_at <= now() THEN EXCLUDED.expires_at ELSE app.chat_limits.expires_at END
    RETURNING hits
  `)).rows;
    return bucket.hits <= limits;
}
export async function answerHelp(raw: string, locale: 'en' | 'am', visitor: string, options: {
    generate?: boolean;
    diagnostics?: boolean;
} = {}) {
    const digest = createHmac('sha256', process.env.BETTER_AUTH_SECRET || 'development').update(visitor).digest('hex');
    if (!await budget(`visitor:${digest}`, 10, 60))
        throw new HTTPException(429, { message: 'Try again in a minute.' });
    const question = raw.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email removed]').replace(/\b\d{7,}\b/g, '[number removed]');
    const words = [...new Set(question.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])]
        .filter((word) => !stopWords.has(word) && !['email', 'removed', 'number'].includes(word)).slice(0, 16);
    const ranked = words.length ? (await db.execute<Article>(sql `
    SELECT a.slug,ch.title,ch.passage AS answer,ch.locale
    FROM app.help_chunks ch JOIN app.help_article_revisions r ON r.id=ch.revision_id JOIN app.help_articles a ON a.id=r.article_id
    CROSS JOIN LATERAL (SELECT to_tsquery('simple', ${words.join(' | ')}) AS query) q
    WHERE r.state='published' AND r.locale=${locale}
      AND to_tsvector('simple',ch.title || ' ' || ch.keywords || ' ' || ch.passage) @@ q.query
    ORDER BY ts_rank(to_tsvector('simple',ch.title || ' ' || ch.keywords || ' ' || ch.passage),q.query) DESC,a.slug
    LIMIT 4
  `)).rows : [];
    const source = (entry: Article) => ({ title: entry.title, url: `/${locale}/help#${entry.slug}` });
    const diagnostic=options.diagnostics?{passages:ranked.map(entry=>({...source(entry),text:entry.answer}))}:{};
    if (!ranked.length)
        return {
            ...diagnostic,mode:'no-match',
            answer: locale === 'am' ? 'ለዚህ ጥያቄ መልስ አላገኘሁም። የእርዳታ ገጹን ይመልከቱ።' : 'I couldn’t find that in the Schoaid help articles.',
            sources: [{ title: locale === 'am' ? 'እርዳታ' : 'Help', url: `/${locale}/help` }],
        };
    const settings=await knowledgeSettings();
    const reply = options.generate !== false && settings.generationEnabled && process.env.XKIRO_API_KEY?.trim() && await budget('provider:day', settings.dailyLimit, 86400)
        ? await generateHelp(question, locale, ranked.map((entry) => ({ title: entry.title, text: entry.answer.slice(0, 1200) }))).catch(() => null)
        : null;
    if (reply)
        return { ...diagnostic,mode:'generated',answer: reply.answer, sources: [...new Set(reply.citations)].map((index) => source(ranked[index - 1])) };
    return { ...diagnostic,mode:'fallback',answer: ranked[0].answer, sources: [source(ranked[0])] };
}
export async function indexHelp(revisionId: string) {
    await db.transaction(async (tx) => {
        const [revision] = (await tx.execute<{
            title: string;
            answer: string;
            keywords: string;
            locale: string;
        }>(sql `
   SELECT title,answer,keywords,locale FROM app.help_article_revisions WHERE id=${revisionId} AND state='published' FOR UPDATE
  `)).rows;
        await tx.execute(sql `DELETE FROM app.help_chunks WHERE revision_id=${revisionId}`);
        if (!revision)
            return;
        const passages = revision.answer.match(/[\s\S]{1,850}(?:\s|$)/g) ?? [revision.answer];
        for (const [index, passage] of passages.entries())
            await tx.execute(sql `INSERT INTO app.help_chunks
   VALUES(${revisionId},${index + 1},${revision.title},${passage},${revision.keywords},${revision.locale})`);
    });
}
