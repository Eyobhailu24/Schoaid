import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { randomUUID } from 'node:crypto';
import { db } from '../../db/client.ts';
import type { ListingInput } from './schemas.ts';
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function writeDraft(tx: Transaction, input: ListingInput, existingId?: string) {
    let id = existingId;
    const degrees = sql `ARRAY[${sql.join(input.degrees.map((degree) => sql `${degree}`), sql `, `)}]::text[]`;
    if (id) {
        const locked = await tx.execute<{
            id: string;
            state: string;
        }>(sql `
      SELECT c.id, c.state FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id = c.scholarship_id
      WHERE c.id = ${id} AND s.slug = ${input.slug} AND c.cycle_key = ${input.cycle}
        AND s.provider_name = ${input.providerName} AND s.destination_country = ${input.country}
      FOR UPDATE OF c
    `);
        if (!locked.rows[0])
            throw new HTTPException(404, { message: 'Draft not found. Keep its slug and cycle unchanged.' });
        if (locked.rows[0].state !== 'draft')
            throw new HTTPException(409, { message: 'Only a draft can be edited.' });
        await tx.execute(sql `
      UPDATE app.scholarship_cycles SET funding_type = ${input.funding}, degree_levels = ${degrees},
        official_url = ${input.officialUrl}, application_url = ${input.applicationUrl ?? null},
        opens_on = ${input.opensOn ?? null}, explicitly_closed = ${input.closed} WHERE id = ${id}
    `);
        await tx.execute(sql `DELETE FROM app.cycle_deadlines WHERE cycle_id = ${id}`);
        await tx.execute(sql `DELETE FROM app.eligibility_rules WHERE cycle_id = ${id}`);
        await tx.execute(sql `DELETE FROM app.cycle_sources WHERE cycle_id = ${id}`);
        await tx.execute(sql `DELETE FROM app.cycle_translations WHERE cycle_id = ${id}`);
    }
    else {
        const scholarship = await tx.execute<{
            id: string;
            provider_name: string;
            destination_country: string;
        }>(sql `
      INSERT INTO app.scholarships (slug, provider_name, destination_country)
      VALUES (${input.slug}, ${input.providerName}, ${input.country})
      ON CONFLICT (slug) DO NOTHING RETURNING id, provider_name, destination_country
    `);
        const existing = scholarship.rows[0] ?? (await tx.execute<{
            id: string;
            provider_name: string;
            destination_country: string;
        }>(sql `
      SELECT id, provider_name, destination_country FROM app.scholarships WHERE slug = ${input.slug}
    `)).rows[0];
        if (existing.provider_name !== input.providerName || existing.destination_country !== input.country) {
            throw new HTTPException(409, { message: 'That slug already belongs to another provider or destination.' });
        }
        const inserted = await tx.execute<{
            id: string;
        }>(sql `
      INSERT INTO app.scholarship_cycles
        (scholarship_id, cycle_key, funding_type, degree_levels, official_url, application_url, opens_on, explicitly_closed)
      VALUES (${existing.id}, ${input.cycle}, ${input.funding}, ${degrees}, ${input.officialUrl},
        ${input.applicationUrl ?? null}, ${input.opensOn ?? null}, ${input.closed})
      ON CONFLICT (scholarship_id, cycle_key) DO NOTHING RETURNING id
    `);
        id = inserted.rows[0]?.id;
        if (!id)
            throw new HTTPException(409, { message: 'This scholarship cycle already exists.' });
    }
    const source = await tx.execute<{
        id: string;
    }>(sql `
    INSERT INTO app.cycle_sources (cycle_id, url, label) VALUES (${id}, ${input.officialUrl}, 'Official provider')
    RETURNING id
  `);
    const sourceId = source.rows[0].id;
    if (input.deadline)
        await tx.execute(sql `
    INSERT INTO app.cycle_deadlines (cycle_id, source_id, kind, source_date)
    VALUES (${id}, ${sourceId}, 'funding', ${input.deadline})
  `);
    const copy = { en: input.en.eligibility, ...(input.am ? { am: input.am.eligibility } : {}) };
    await tx.execute(sql `
    INSERT INTO app.eligibility_rules (cycle_id, source_id, rule_type, definition)
    VALUES (${id}, ${sourceId}, 'editorial_summary', ${JSON.stringify({ copy })}::jsonb)
  `);
    const criteria = input.eligibilityRules;
    const requirements = [
        ['citizenship_allowed', criteria?.citizenships?.length ? { countries: criteria.citizenships } : null],
        ['degree_level_required', criteria?.education?.length ? { levels: criteria.education } : null],
        ['english_score_minimum', criteria?.english],
    ] as const;
    for (const [type, definition] of requirements) {
        if (!definition)
            continue;
        await tx.execute(sql `INSERT INTO app.eligibility_rules (cycle_id,source_id,rule_type,definition)
      VALUES (${id},${sourceId},${type},${JSON.stringify(definition)}::jsonb)`);
    }
    for (const [locale, value] of [['en', input.en], ['am', input.am]] as const) {
        if (!value)
            continue;
        await tx.execute(sql `
      INSERT INTO app.cycle_translations (cycle_id, locale, title, summary, funding_details)
      VALUES (${id}, ${locale}, ${value.title}, ${value.summary}, ${value.fundingDetails})
    `);
    }
    return id;
}
export async function saveDraft(input: ListingInput, actor: string, existingId?: string) {
    return db.transaction(async (tx) => {
        if (existingId) {
            const [current] = (await tx.execute<{
                state: string;
                revision: number;
            }>(sql `SELECT state,revision FROM app.scholarship_cycles WHERE id=${existingId} FOR UPDATE`)).rows;
            if (!current)
                throw new HTTPException(404, { message: 'Scholarship not found.' });
            if (current.state === 'published') {
                await tx.execute(sql `INSERT INTO app.catalog_edits(cycle_id,base_revision,input,actor_id) VALUES
          (${existingId},${current.revision},${JSON.stringify(input)}::jsonb,${actor})
          ON CONFLICT(cycle_id) DO UPDATE SET input=excluded.input,actor_id=excluded.actor_id,base_revision=excluded.base_revision,updated_at=now()`);
                await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id)
          VALUES (${actor},'catalog.change_proposed','scholarship_cycle',${existingId})`);
                return existingId;
            }
        }
        const id = await writeDraft(tx, input, existingId);
        await tx.execute(sql `
      INSERT INTO app.audit_log (actor_user_id, action, target_type, target_id)
      VALUES (${actor}, ${existingId ? 'draft.updated' : 'draft.created'}, 'scholarship_cycle', ${id})
    `);
        return id;
    });
}
export async function publishDraft(id: string, actor: string) {
    await db.transaction(async (tx) => {
        const [current] = (await tx.execute<{
            state: string;
            revision: number;
        }>(sql `SELECT state,revision FROM app.scholarship_cycles WHERE id=${id} FOR UPDATE`)).rows;
        if (!current)
            throw new HTTPException(404, { message: 'Scholarship not found.' });
        if (current.state === 'published') {
            const [pending] = (await tx.execute<{
                input: ListingInput;
                base_revision: number;
            }>(sql `SELECT input,base_revision FROM app.catalog_edits WHERE cycle_id=${id}`)).rows;
            if (!pending || pending.base_revision !== current.revision)
                throw new HTTPException(409, { message: 'Refresh and review the latest changes.' });
            await tx.execute(sql `INSERT INTO app.catalog_revisions(cycle_id,revision,snapshot,actor_id)
        SELECT c.id,c.revision,jsonb_build_object('cycle',to_jsonb(c),'rules',
          (SELECT jsonb_agg(to_jsonb(r)) FROM app.eligibility_rules r WHERE cycle_id=c.id),'translations',
          (SELECT jsonb_agg(to_jsonb(t)) FROM app.cycle_translations t WHERE cycle_id=c.id)),${actor}
        FROM app.scholarship_cycles c WHERE c.id=${id} ON CONFLICT DO NOTHING`);
            await tx.execute(sql `UPDATE app.scholarship_cycles SET state='draft',revision=revision+1 WHERE id=${id}`);
            await writeDraft(tx, pending.input, id);
            await tx.execute(sql `DELETE FROM app.catalog_edits WHERE cycle_id=${id}`);
        }
        const changed = await tx.execute<{
            official_url: string;
        }>(sql `
      UPDATE app.scholarship_cycles SET state = 'published', published_at = now()
      WHERE id = ${id} AND state = 'draft' RETURNING official_url
    `);
        if (!changed.rows[0])
            throw new HTTPException(409, { message: 'Only a draft can be published.' });
        const source = await tx.execute(sql `
      UPDATE app.cycle_sources SET verified_at = now(), verified_by = ${actor}
      WHERE cycle_id = ${id} AND url = ${changed.rows[0].official_url} RETURNING id
    `);
        if (!source.rows.length)
            throw new HTTPException(409, { message: 'Add an official source first.' });
        await tx.execute(sql `
      INSERT INTO app.audit_log (actor_user_id, action, target_type, target_id)
      VALUES (${actor}, 'draft.published', 'scholarship_cycle', ${id})
    `);
    });
}
export async function updatePublishedDeadline(id: string, actor: string, date: string, url: string) {
    return db.transaction(async (tx) => {
        const [cycle] = (await tx.execute<{
            id: string;
            opens_on: string | null;
        }>(sql `
      SELECT id,opens_on::text FROM app.scholarship_cycles WHERE id=${id} AND state='published' FOR UPDATE
    `)).rows;
        if (!cycle)
            throw new HTTPException(404, { message: 'Published scholarship not found.' });
        if (cycle.opens_on && cycle.opens_on > date)
            throw new HTTPException(400, { message: 'The deadline must follow the opening date.' });
        const [before] = (await tx.execute<{
            date: string | null;
        }>(sql `
      SELECT min(source_date)::text AS date FROM app.cycle_deadlines WHERE cycle_id=${id} AND kind='funding'
    `)).rows;
        if (before.date === date)
            return;
        const [source] = (await tx.execute<{
            id: string;
        }>(sql `
      INSERT INTO app.cycle_sources(cycle_id,url,label,verified_at,verified_by)
      VALUES (${id},${url},'Verified deadline',now(),${actor})
      ON CONFLICT(cycle_id,url) DO UPDATE SET verified_at=now(),verified_by=excluded.verified_by RETURNING id
    `)).rows;
        await tx.execute(sql `DELETE FROM app.cycle_deadlines WHERE cycle_id=${id} AND kind='funding'`);
        await tx.execute(sql `INSERT INTO app.cycle_deadlines(cycle_id,source_id,kind,source_date) VALUES (${id},${source.id},'funding',${date})`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id,details)
      VALUES (${actor},'deadline.verified','scholarship_cycle',${id},
        jsonb_build_object('previous',${before.date}::text,'current',${date}::text,'source',${url}::text))`);
        await tx.execute(sql `UPDATE app.scholarship_cycles SET revision=revision+1 WHERE id=${id}`);
        await tx.execute(sql `DELETE FROM app.catalog_edits WHERE cycle_id=${id}`);
        const revision = randomUUID();
        await tx.execute(sql `INSERT INTO app.outbox_jobs(kind,idempotency_key,payload)
      SELECT 'deadline_update','deadline:'||${revision}||':'||subscribers.user_id,
        jsonb_build_object('userId',subscribers.user_id,'cycleId',${id}::text)
      FROM (SELECT user_id FROM app.saved_scholarships WHERE cycle_id=${id}
        UNION SELECT user_id FROM app.applications WHERE cycle_id=${id}) subscribers
      JOIN app.notification_preferences n ON n.user_id=subscribers.user_id AND n.channel='email' AND n.purpose='deadline_updates' AND n.enabled
      JOIN public."user" u ON u.id=subscribers.user_id AND u."emailVerified" ON CONFLICT DO NOTHING`);
    });
}
export async function listEditorial(id?: string) {
    return (await db.execute(sql `
    SELECT c.id, c.state, c.revision,(SELECT input FROM app.catalog_edits WHERE cycle_id=c.id) AS pending, s.slug, s.provider_name AS "providerName", s.destination_country AS country,
      c.cycle_key AS cycle, c.funding_type AS funding, c.degree_levels AS degrees,
      c.official_url AS "officialUrl", c.application_url AS "applicationUrl",
      c.opens_on::text AS "opensOn", c.explicitly_closed AS closed,
      (SELECT min(source_date)::text FROM app.cycle_deadlines WHERE cycle_id = c.id AND kind = 'funding') AS deadline,
      (SELECT jsonb_object_agg(CASE rule_type WHEN 'citizenship_allowed' THEN 'citizenships'
        WHEN 'degree_level_required' THEN 'education' ELSE 'english' END,
        CASE rule_type WHEN 'citizenship_allowed' THEN definition->'countries'
        WHEN 'degree_level_required' THEN definition->'levels' ELSE definition END)
        FROM app.eligibility_rules WHERE cycle_id=c.id AND rule_type IN ('citizenship_allowed','degree_level_required','english_score_minimum')
      ) AS "eligibilityRules",
      (SELECT jsonb_object_agg(t.locale, jsonb_build_object(
        'title', t.title, 'summary', t.summary, 'fundingDetails', t.funding_details,
        'eligibility', COALESCE(rule.definition -> 'copy' ->> t.locale, '')
      )) FROM app.cycle_translations t WHERE t.cycle_id = c.id) AS translations
    FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id = c.scholarship_id
    LEFT JOIN LATERAL (SELECT definition FROM app.eligibility_rules WHERE cycle_id = c.id AND rule_type = 'editorial_summary' LIMIT 1) rule ON true
    WHERE (${id ?? null}::uuid IS NULL OR c.id=${id ?? null})
    ORDER BY CASE WHEN c.state = 'draft' THEN 0 ELSE 1 END, s.slug, c.cycle_key DESC LIMIT 100
  `)).rows;
}
export async function deleteCycle(id: string, actor: string) {
    await db.transaction(async (tx) => {
        const [cycle] = (await tx.execute<{
            state: string;
            scholarship_id: string;
        }>(sql `SELECT state,scholarship_id FROM app.scholarship_cycles WHERE id=${id} FOR UPDATE`)).rows;
        if (!cycle)
            throw new HTTPException(404, { message: 'Scholarship not found.' });
        if (cycle.state !== 'draft')
            throw new HTTPException(409, { message: 'Only unused drafts can be deleted. Archive published scholarships.' });
        if ((await tx.execute(sql `SELECT 1 FROM app.applications WHERE cycle_id=${id} UNION ALL SELECT 1 FROM app.guides WHERE cycle_id=${id}
    UNION ALL SELECT 1 FROM app.discovery_sources WHERE cycle_id=${id} UNION ALL SELECT 1 FROM app.discovery_candidates WHERE draft_id=${id} LIMIT 1`)).rows.length)
            throw new HTTPException(409, { message: 'This draft is referenced. Archive it instead.' });
        await tx.execute(sql `DELETE FROM app.catalog_edits WHERE cycle_id=${id}`);
        await tx.execute(sql `DELETE FROM app.catalog_revisions WHERE cycle_id=${id}`);
        await tx.execute(sql `DELETE FROM app.saved_scholarships WHERE cycle_id=${id}`);
        await tx.execute(sql `DELETE FROM app.scholarship_cycles WHERE id=${id}`);
        await tx.execute(sql `DELETE FROM app.scholarships s WHERE id=${cycle.scholarship_id} AND NOT EXISTS(SELECT 1 FROM app.scholarship_cycles WHERE scholarship_id=s.id)`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'catalog.deleted','scholarship_cycle',${id})`);
    });
}
export async function restoreCycle(id: string, actor: string) {
    await db.transaction(async (tx) => {
        const changed = await tx.execute(sql `UPDATE app.scholarship_cycles SET state='draft',revision=revision+1 WHERE id=${id} AND state='archived' RETURNING id`);
        if (!changed.rows.length)
            throw new HTTPException(409, { message: 'Choose an archived scholarship.' });
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'catalog.restored','scholarship_cycle',${id})`);
    });
}
export async function archiveCycle(id: string, actor: string) {
    await db.transaction(async (tx) => {
        const changed = await tx.execute(sql `UPDATE app.scholarship_cycles SET state='archived',revision=revision+1 WHERE id=${id} AND state<>'archived' RETURNING id`);
        if (!changed.rows.length)
            throw new HTTPException(409, { message: 'This scholarship is already archived or unavailable.' });
        await tx.execute(sql `DELETE FROM app.catalog_edits WHERE cycle_id=${id}`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'catalog.archived','scholarship_cycle',${id})`);
    });
}
