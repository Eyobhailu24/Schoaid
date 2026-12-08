import { createSlug } from '../../db/identifiers.ts';
import { load } from 'cheerio';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { createHash } from 'node:crypto';
import { starterCatalog } from '../../../drizzle/starter-catalog.ts';
import { db } from '../../db/client.ts';
import { getPublished } from '../catalog/repository.ts';
import type { ListingInput } from '../catalog/schemas.ts';
import { writeDraft } from '../catalog/service.ts';
import { extractFields } from './extract.ts';
import { discoverySettings } from './settings.ts';
const approvedHosts = new Set(starterCatalog.map(({ officialUrl }) => new URL(officialUrl).hostname.replace(/^www\./, '')));
for (const host of (process.env.DISCOVERY_SOURCE_HOSTS || '').split(',')) {
    const value = host.trim().toLowerCase().replace(/^www\./, '');
    if (value && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(value))
        approvedHosts.add(value);
}
function approvedUrl(value: string) {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password || !approvedHosts.has(url.hostname.replace(/^www\./, ''))) {
        throw new HTTPException(400, { message: 'Use an approved official scholarship source.' });
    }
    url.hash = '';
    return url;
}
async function officialPage(source: string, depth = 0): Promise<{
    html: string;
    url: URL;
}> {
    const url = approvedUrl(source);
    const response = await fetch(url, { redirect: 'manual', headers: {
            accept: 'text/html', 'user-agent': 'Schoaid Scholarship Source Monitor/1.0',
        }, signal: AbortSignal.timeout(10000) });
    if ([301, 302, 303, 307, 308].includes(response.status) && depth < 3) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (location)
            return officialPage(new URL(location, url).href, depth + 1);
    }
    if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/html')) {
        await response.body?.cancel();
        throw new Error(`No readable HTML (HTTP ${response.status}).`);
    }
    const reader = response.body.getReader();
    let length = 0;
    const chunks: Buffer[] = [];
    while (true) {
        const { value, done } = await reader.read();
        if (done)
            break;
        length += value.byteLength;
        if (length > 2000000) {
            await reader.cancel();
            throw new Error('Source page exceeds the size limit.');
        }
        chunks.push(Buffer.from(value));
    }
    return { html: Buffer.concat(chunks).toString('utf8'), url };
}
type Source = {
    id: string;
    label: string;
    url: string;
    last_digest: string | null;
    enabled: boolean;
    cycle_id: string | null;
};
export async function seedDiscoverySources() {
    for (const source of starterCatalog)
        await db.execute(sql `
    INSERT INTO app.discovery_sources (label,url,cycle_id) VALUES
    (${source.en.title},${source.officialUrl},(SELECT c.id FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id
      WHERE s.slug=${source.slug} AND c.cycle_key=${source.cycle} LIMIT 1)) ON CONFLICT(url) DO NOTHING`);
}
export async function saveDiscoverySource(label: string, url: string, enabled: boolean, actor?: string, id?: string) {
    const canonical = approvedUrl(url).href;
    return db.transaction(async (tx) => {
        const result = id ? await tx.execute<{
            id: string;
        }>(sql `UPDATE app.discovery_sources SET label=${label},url=${canonical},enabled=${enabled} WHERE id=${id} RETURNING id`)
            : await tx.execute<{
                id: string;
            }>(sql `INSERT INTO app.discovery_sources (label,url,enabled) VALUES (${label},${canonical},${enabled}) ON CONFLICT(url) DO UPDATE SET label=excluded.label,enabled=excluded.enabled RETURNING id`);
        if (!result.rows.length)
            throw new HTTPException(404, { message: 'Source not found.' });
        if (actor)
            await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'discovery.source_saved','discovery_source',${result.rows[0].id})`);
        return result.rows[0];
    });
}
export async function discoveryItem(kind: 'sources' | 'candidates' | 'runs', id: string) {
    const source = kind === 'sources' ? sql `SELECT id,label,url,enabled,last_error AS error FROM app.discovery_sources WHERE id=${id}` : kind === 'runs' ?
        sql `SELECT id,started_at AS "startedAt",completed_at AS "completedAt",status,checked,errors FROM app.discovery_runs WHERE id=${id}` :
        sql `SELECT c.id,c.title,c.link_url AS url,c.evidence,c.status,c.proposed,c.draft_id AS "draftId",c.reviewed_at AS "reviewedAt",s.label AS source,s.cycle_id AS "cycleId" FROM app.discovery_candidates c JOIN app.discovery_sources s ON s.id=c.source_id WHERE c.id=${id}`;
    const [item] = (await db.execute(source)).rows;
    if (!item)
        throw new HTTPException(404, { message: 'Item not found.' });
    return item;
}
export async function deleteDiscovery(kind: 'sources' | 'candidates', id: string, actor: string) {
    await db.transaction(async (tx) => {
        if (kind === 'sources') {
            if (!(await tx.execute(sql `SELECT 1 FROM app.discovery_sources WHERE id=${id} FOR UPDATE`)).rows.length)
                throw new HTTPException(404, { message: 'Source not found.' });
            if ((await tx.execute(sql `SELECT 1 FROM app.discovery_candidates WHERE source_id=${id} LIMIT 1`)).rows.length)
                throw new HTTPException(409, { message: 'This source has discovery history. Pause it instead.' });
            await tx.execute(sql `DELETE FROM app.discovery_sources WHERE id=${id}`);
        }
        else {
            const changed = await tx.execute(sql `DELETE FROM app.discovery_candidates WHERE id=${id} AND status<>'accepted' RETURNING id`);
            if (!changed.rows.length)
                throw new HTTPException(409, { message: 'Accepted candidates retain their editorial history.' });
        }
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'discovery.deleted',${kind},${id})`);
    });
}
export async function discoveryDashboard() {
    const [sources, candidates, runs] = await Promise.all([
        db.execute(sql `SELECT id,label,url,enabled,checked_at AS "checkedAt",last_error AS error FROM app.discovery_sources ORDER BY label LIMIT 150`),
        db.execute(sql `SELECT c.id,c.link_url AS url,c.title,c.evidence,c.status,c.draft_id AS "draftId",c.created_at AS "createdAt",
      s.label AS source,s.cycle_id AS "cycleId",c.proposed FROM app.discovery_candidates c JOIN app.discovery_sources s ON s.id=c.source_id
      ORDER BY (c.status='pending') DESC,c.created_at DESC LIMIT 100`),
        db.execute(sql `SELECT started_at AS "startedAt",completed_at AS "completedAt",status,checked,errors FROM app.discovery_runs ORDER BY started_at DESC LIMIT 10`),
    ]);
    return { sources: sources.rows, candidates: candidates.rows, runs: runs.rows };
}
async function scanSource(run: string, source: Source) {
    const { html, url } = await officialPage(source.url);
    const $ = load(html);
    $('script,style,header,nav,footer,aside,noscript,[aria-hidden=true]').remove();
    const main = $('main,[role=main]').first();
    const article = main.length ? main : $('body');
    const text = article.text().replace(/\s+/g, ' ').trim();
    if (text.length < 100)
        throw new Error('Source has too little readable text.');
    const digest = createHash('sha256').update(url.href).update(text).digest('hex');
    const evidence = text.match(/.{0,120}\b(?:deadline|eligib|apply|applications|funding|tuition|closes)\b.{0,200}/gi)?.slice(0, 14).join('\n\n') || text.slice(0, 3800);
    const candidates: {
        title: string;
        url: string;
        evidence: string;
        digest: string;
    }[] = [];
    if (digest !== source.last_digest)
        candidates.push({
            title: $('h1').first().text().trim().slice(0, 160) || source.label, url: url.href, evidence, digest,
        });
    article.find('a[href]').each((_, element) => {
        if (candidates.length >= 8)
            return false;
        const title = $(element).text().replace(/\s+/g, ' ').trim();
        if (title.length < 14 || !/scholarship|fellowship|funding|call for applications/i.test(title))
            return;
        try {
            const link = approvedUrl(new URL($(element).attr('href')!, url).href);
            if (link.href === url.href)
                return;
            candidates.push({
                title: title.slice(0, 160), url: link.href, evidence: `Official source links to ${title}.`,
                digest: createHash('sha256').update(link.href).update(title).digest('hex')
            });
        }
        catch { /* Ignore links outside the approved registry. */ }
    });
    const current = source.cycle_id ? await getPublished(source.cycle_id, 'en') : null;
    await db.transaction(async (tx) => {
        for (const candidate of candidates)
            await tx.execute(sql `INSERT INTO app.discovery_candidates (source_id,run_id,link_url,title,evidence,digest,proposed)
      VALUES (${source.id},${run},${candidate.url},${candidate.title},${candidate.evidence.slice(0, 6000)},${candidate.digest},
       ${JSON.stringify({ current: current ? {
                    title: current.title, deadline: current.deadline, opensOn: current.opensOn, eligibility: current.eligibility, fundingDetails: current.fundingDetails
                } : null,
                extracted: extractFields(candidate.url === url.href ? text : candidate.evidence, candidate.title, candidate.url) })}::jsonb)
      ON CONFLICT (source_id,digest) DO NOTHING`);
        await tx.execute(sql `UPDATE app.discovery_sources SET checked_at=now(),last_digest=${digest},last_error=NULL,failures=0,next_retry_at=NULL WHERE id=${source.id}`);
    });
}
export async function runDiscovery(force = false) {
    const settings = await discoverySettings();
    if (!settings.enabled && !force)
        return false;
    const days = settings.intervalDays;
    const [run] = (await db.execute<{
        id: string;
    }>(sql `INSERT INTO app.discovery_runs (period_start,status)
    VALUES ((date '2026-01-05'+((floor(((now() AT TIME ZONE 'Africa/Addis_Ababa')::date-date '2026-01-05')::numeric/${days})::int)*${days})),'running')
    ON CONFLICT (period_start) DO UPDATE SET status='running',started_at=now(),completed_at=NULL
    WHERE (app.discovery_runs.status='running' AND app.discovery_runs.started_at<now()-interval '2 hours')
      OR (app.discovery_runs.status='failed' AND app.discovery_runs.started_at<now()-interval '12 hours')
      OR (${force} AND app.discovery_runs.status<>'running') RETURNING id`)).rows;
    if (!run)
        return false;
    let errors = 0;
    let checked = 0;
    try {
        const { rows } = await db.execute<Source>(sql `SELECT id,label,url,last_digest,enabled,cycle_id FROM app.discovery_sources WHERE enabled ORDER BY checked_at NULLS FIRST LIMIT 150`);
        for (const source of rows) {
            try {
                await scanSource(run.id, source);
                checked++;
            }
            catch (error) {
                errors++;
                const message = error instanceof HTTPException ? error.message : error instanceof Error ? error.message : 'Source check failed.';
                await db.execute(sql `UPDATE app.discovery_sources SET checked_at=now(),last_error=${message.slice(0, 250)},failures=failures+1,next_retry_at=now()+interval '15 minutes' WHERE id=${source.id}`);
            }
        }
    }
    catch (error) {
        errors++;
        throw error;
    }
    finally {
        await db.execute(sql `UPDATE app.discovery_runs SET checked=${checked},errors=${errors},completed_at=now(),
      status=${errors && !checked ? 'failed' : 'completed'} WHERE id=${run.id}`);
    }
    return true;
}
export async function decideCandidate(id: string, actor: string, proposed?: Omit<ListingInput,'slug'>) {
    return db.transaction(async (tx) => {
        const [row] = (await tx.execute<{
            link_url: string;
            status: string;
            cycle_id: string | null;
        }>(sql `
      SELECT c.link_url,c.status,s.cycle_id FROM app.discovery_candidates c JOIN app.discovery_sources s ON s.id=c.source_id WHERE c.id=${id} FOR UPDATE OF c`)).rows;
        if (!row || row.status !== 'pending')
            throw new HTTPException(409, { message: 'This proposal has already been reviewed.' });
        const [linked]=row.cycle_id?(await tx.execute<{slug:string;cycle:string}>(sql`SELECT s.slug,c.cycle_key AS cycle FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id WHERE c.id=${row.cycle_id}`)).rows:[];
        const input=proposed?{...proposed,slug:linked?.slug??createSlug(proposed.en.title),cycle:linked?.cycle??proposed.cycle}:undefined;
        if (input && approvedUrl(input.officialUrl).href !== approvedUrl(row.link_url).href) {
            throw new HTTPException(400, { message: 'Keep the official source from the discovery proposal.' });
        }
        let draftId: string | null = null;
        if (input) {
            const [existing] = (await tx.execute<{
                id: string;
                state: string;
                revision: number;
            }>(sql `
        SELECT c.id,c.state,c.revision FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id
        WHERE s.slug=${input.slug} AND c.cycle_key=${input.cycle} FOR UPDATE OF c`)).rows;
            if (existing?.state === 'published') {
                await tx.execute(sql `INSERT INTO app.catalog_edits(cycle_id,base_revision,input,actor_id)
          VALUES(${existing.id},${existing.revision},${JSON.stringify(input)}::jsonb,${actor})
          ON CONFLICT(cycle_id) DO UPDATE SET input=excluded.input,base_revision=excluded.base_revision,actor_id=excluded.actor_id,updated_at=now()`);
                draftId = existing.id;
            }
            else
                draftId = await writeDraft(tx, input, existing?.id);
        }
        await tx.execute(sql `UPDATE app.discovery_candidates SET status=${draftId ? 'accepted' : 'dismissed'},reviewed_at=now(),reviewed_by=${actor},draft_id=${draftId} WHERE id=${id}`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id)
      VALUES (${actor},${draftId ? 'discovery.draft_created' : 'discovery.dismissed'},'discovery_candidate',${id})`);
        return { draftId };
    });
}
export async function retryDiscoverySources() {
    if (!(await discoverySettings()).enabled)
        return;
    const { rows } = await db.execute<Source>(sql `UPDATE app.discovery_sources SET next_retry_at=now()+interval '10 minutes'
   WHERE id IN(SELECT id FROM app.discovery_sources WHERE enabled AND failures BETWEEN 1 AND 4 AND next_retry_at<=now()
     ORDER BY next_retry_at LIMIT 5 FOR UPDATE SKIP LOCKED) RETURNING *`);
    const [run] = (await db.execute<{
        id: string;
    }>(sql `SELECT id FROM app.discovery_runs ORDER BY started_at DESC LIMIT 1`)).rows;
    if (!run)
        return;
    for (const source of rows) {
        try {
            await scanSource(run.id, source);
        }
        catch (error) {
            await db.execute(sql `UPDATE app.discovery_sources SET failures=failures+1,next_retry_at=now()+make_interval(mins=>15*power(2,failures)::int),
    last_error=${(error instanceof Error ? error.message : 'Source retry failed').slice(0, 250)} WHERE id=${source.id}`);
        }
    }
}
