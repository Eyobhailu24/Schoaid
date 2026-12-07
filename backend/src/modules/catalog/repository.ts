import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import type { CatalogFilters } from './schemas.ts';

export type Listing = {
  id: string; slug: string; title: string; summary: string; providerName: string;
  country: string; cycle: string; funding: string; degrees: string[]; locale: string;
  fundingDetails: string; eligibility: string; officialUrl: string; applicationUrl: string | null;
  deadline: string | null; opensOn: string | null; verifiedOn: string | null;
  status: 'open' | 'upcoming' | 'closed' | 'check-source';
};

function published(locale: string) {
  return sql`
    SELECT c.id, s.slug, t.title, t.summary, s.provider_name AS "providerName",
      s.destination_country AS country, c.cycle_key AS cycle, c.funding_type AS funding,
      c.degree_levels AS degrees, t.locale, t.funding_details AS "fundingDetails",
      COALESCE(rule.definition -> 'copy' ->> t.locale, rule.definition -> 'copy' ->> 'en', '') AS eligibility,
      c.official_url AS "officialUrl", c.application_url AS "applicationUrl",
      d.source_date::text AS deadline, c.opens_on::text AS "opensOn",
      (src.verified_at AT TIME ZONE 'UTC')::date::text AS "verifiedOn",
      CASE
        WHEN c.explicitly_closed OR d.closes_at < now() OR d.source_date < (now() AT TIME ZONE 'Africa/Addis_Ababa')::date THEN 'closed'
        WHEN c.opens_on > (now() AT TIME ZONE 'Africa/Addis_Ababa')::date THEN 'upcoming'
        WHEN c.opens_on IS NOT NULL AND d.source_date IS NOT NULL THEN 'open'
        ELSE 'check-source'
      END AS status, c.published_at
    FROM app.scholarship_cycles c
    JOIN app.scholarships s ON s.id = c.scholarship_id
    JOIN LATERAL (
      SELECT * FROM app.cycle_translations
      WHERE cycle_id = c.id AND locale IN (${locale}, 'en') ORDER BY (locale = ${locale}) DESC LIMIT 1
    ) t ON true
    JOIN app.cycle_sources src ON src.cycle_id = c.id AND src.url = c.official_url AND src.verified_at IS NOT NULL
    LEFT JOIN LATERAL (
      SELECT source_date, closes_at FROM app.cycle_deadlines WHERE cycle_id = c.id AND kind = 'funding'
      ORDER BY source_date LIMIT 1
    ) d ON true
    LEFT JOIN LATERAL (
      SELECT definition FROM app.eligibility_rules WHERE cycle_id = c.id AND rule_type = 'editorial_summary' LIMIT 1
    ) rule ON true
    WHERE c.state = 'published'
  `;
}

export async function listPublished(filters: CatalogFilters) {
  const pageSize = 12;
  const search = `%${filters.q.replace(/[\\%_]/g, '\\$&')}%`;
  const result = await db.execute<Listing>(sql`
    SELECT * FROM (${published(filters.locale)}) listing
    WHERE (${filters.q} = '' OR title ILIKE ${search} OR summary ILIKE ${search} OR "providerName" ILIKE ${search})
      AND (${filters.funding ?? null}::text IS NULL OR funding = ${filters.funding ?? null})
      AND (${filters.degree ?? null}::text IS NULL OR ${filters.degree ?? null} = ANY(degrees))
      AND (${filters.country ?? null}::text IS NULL OR country = ${filters.country ?? null})
      AND (${filters.status ?? null}::text IS NULL OR status = ${filters.status ?? null})
    ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'check-source' THEN 2 ELSE 3 END,
      deadline NULLS LAST, published_at DESC, id
    LIMIT ${pageSize + 1} OFFSET ${(filters.page - 1) * pageSize}
  `);
  return { items: result.rows.slice(0, pageSize), page: filters.page, hasNext: result.rows.length > pageSize };
}

export async function getPublished(id: string, locale: string) {
  return (await db.execute<Listing>(sql`
    SELECT * FROM (${published(locale)}) listing WHERE id = ${id}
  `)).rows[0];
}

export async function publicIndex(after?: string) {
  const { rows } = await db.execute<{ id: string }>(sql`
    SELECT id FROM (${published('en')}) listing
    WHERE (${after ?? null}::uuid IS NULL OR id > ${after ?? null}::uuid)
    ORDER BY id LIMIT 501
  `);
  return { items: rows.slice(0, 500), after: rows.length > 500 ? rows[499].id : null };
}

export async function listSaved(userId: string, locale: string) {
  return (await db.execute<Listing>(sql`
    SELECT listing.* FROM app.saved_scholarships saved
    JOIN (${published(locale)}) listing ON listing.id = saved.cycle_id
    WHERE saved.user_id = ${userId} ORDER BY saved.saved_at DESC LIMIT 100
  `)).rows;
}
