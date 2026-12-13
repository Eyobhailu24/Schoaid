import {roadmapEvidence} from '../roadmaps/assistant.ts';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { createHmac } from 'node:crypto';
import { db } from '../../db/client.ts';
import { paginate, type PageQuery } from '../../routes/pagination.ts';
import { generateHelp } from '../../integrations/xkiro.ts';
import { knowledgeSettings } from '../knowledge/settings.ts';
import { cleanHelpText,currentHelpFacts,helpSource,retrieveHelp,isWebsiteQuestion,type HelpContext } from './retrieval.ts';
import { destination,destinationLabel,destinationUrl,type Viewer } from '../knowledge/destinations.ts';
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
export async function helpArticles(locale: string, query: PageQuery, article?: string) {
    return paginate<Article>(sql `
    SELECT a.slug,r.title,r.answer,r.locale FROM app.help_articles a JOIN app.help_article_revisions r ON a.id = r.article_id
    WHERE r.state = 'published' AND r.locale = ${locale} AND (${article ?? null}::text IS NULL OR a.slug=${article ?? null})
  `, query, sql`slug`);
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
export async function answerHelp(raw:string,locale:'en'|'am',visitor:string,options:{generate?:boolean;diagnostics?:boolean;context?:HelpContext;viewer?:Viewer;userId?:string}={}) {
 const digest=createHmac('sha256',process.env.BETTER_AUTH_SECRET||'development').update(visitor).digest('hex');
 if(!await budget(`visitor:${digest}`,10,60))throw new HTTPException(429,{message:locale==='am'?'\u1260\u12a0\u1295\u12f5 \u12f0\u1242\u1243 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362':'Please try again in a minute.'});
 const question=cleanHelpText(raw),viewer=options.viewer??'guest';
 const context:HelpContext={...options.context,history:options.context?.history?.slice(-8).map(entry=>({...entry,text:cleanHelpText(entry.text)}))};
 const websiteQuestion=isWebsiteQuestion(question);
 const stepEvidence=context.roadmap&&!websiteQuestion&&options.userId?await roadmapEvidence(options.userId,context.roadmap.applicationId,context.roadmap.stepId,locale):undefined;
 const ranked=context.roadmap&&!websiteQuestion?(stepEvidence?[stepEvidence]:[]):await retrieveHelp(question,locale,context);
 const source=(entry:typeof ranked[number])=>'url' in entry?{title:entry.title,url:entry.url}:helpSource(entry,locale,viewer);
 const diagnostic=options.diagnostics?{passages:ranked.map(entry=>({...source(entry),kind:entry.kind,text:entry.answer}))}:{};
 if(!ranked.length)return {...diagnostic,mode:'no-match',answer:locale==='am'?'\u12ed\u1205\u1295 \u1308\u1293 \u121b\u1228\u130b\u1308\u1325 \u12a0\u120d\u127b\u120d\u12a9\u121d\u1362 \u1235\u1208 Schoaid \u12a0\u1320\u1243\u1240\u121d \u1218\u1320\u12e8\u1245 \u12ed\u127d\u120b\u1209\u1362 \u12e8\u1275\u129b\u12cd \u12f0\u1228\u1303 \u120b\u12ed \u12a5\u1295\u12f0\u1270\u1278\u1308\u1229 \u12ed\u1295\u1308\u1229\u129d\u1363 \u12c8\u12ed\u121d \u12f5\u130b\u134d \u12eb\u1290\u130b\u130d\u1229\u1362':"I’m not sure about that yet. I can help you use Schoaid. Tell me which page or step you are stuck on, or contact Support.",sources:[{title:locale==='am'?'\u12f5\u130b\u134d':'Contact Support',url:destinationUrl('support',locale)}],actions:[]};
 const facts=await currentHelpFacts(ranked[0].topic,locale);
 const evidence=ranked.map((entry,index)=>({title:entry.title,text:entry.answer.slice(0,1800)+(index===0&&facts?'\n'+facts:'')}));
 const settings=await knowledgeSettings();
 const reply=options.generate!==false&&settings.generationEnabled&&process.env.XKIRO_API_KEY?.trim()&&await budget('provider:day',settings.dailyLimit,86400)
  ?await generateHelp(question,locale,evidence,context).catch(()=>null):null;
 const selected=reply?[...new Set(reply.citations)].map(index=>ranked[index-1]):[ranked[0]];
 const sources=selected.map(source).filter((entry,index,all)=>all.findIndex(other=>other.url===entry.url)===index);
 const actions=selected.map(entry=>{const key=destination.safeParse(entry.destination);return entry.kind==='platform'&&key.success?{title:destinationLabel(key.data,locale),url:destinationUrl(key.data,locale,viewer)}:source(entry);}).filter((entry,index,all)=>all.findIndex(other=>other.url===entry.url)===index).slice(0,3);
 return {...diagnostic,mode:reply?'generated':'fallback',answer:reply?reply.answer.replace(/https?:\/\/\S+|www\.\S+/gi,''):ranked[0].answer.slice(0,1600)+(facts?'\n\n'+facts:''),sources,actions};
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
