import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { saveRoadmap } from './service.ts';
import { materialize } from './rules.ts';
import { seedRoadmapGuidanceDrafts } from '../knowledge/seed.ts';
import type { DocumentInput } from './schemas.ts';

// These are editorial research scaffolds, never published guidance.
export function researchTemplate(
  title: string,
  locale: 'en' | 'am',
  country: string | null,
  cycleIds: string[],
  url: string,
  us = false,
): DocumentInput {
  const am = locale === 'am',
    source = randomUUID();
  const titles = us
    ? [
        'Confirm evaluation requirements (including WES where applicable)',
        'University and scholarship applications',
        'Admission and institution documents',
        'SEVIS payment requirements',
        'DS-160 application requirements',
        'Financial evidence',
        'Embassy appointment and interview',
        'Decision and travel preparations',
      ]
    : am
      ? [
          'ብቁነትንና መስፈርቶችን ማረጋገጥ',
          'ሰነዶችንና ቅጾችን ማዘጋጀት',
          'የስኮላርሺፕና የዩኒቨርሲቲ ማመልከቻ',
          'ውጤትና የመቀበያ ሰነዶች',
          'የመዳረሻ አገር ቪዛና ኤምባሲ',
          'ውሳኔና የጉዞ ዝግጅት',
        ]
      : [
          'Confirm eligibility and requirements',
          'Prepare documents and forms',
          'Scholarship and university applications',
          'Decision and admission documents',
          'Destination visa and embassy process',
          'Decision and travel preparations',
        ];
  return materialize({
    title,
    locale,
    country,
    cycleIds,
    university: '',
    summary: am
      ? 'ይህ ለአርታኢዎች የምርምር ረቂቅ ነው። ይፋ ከመውጣቱ በፊት ይፋዊ መመሪያዎችን፣ የቅጽ ምስሎችንና እርምጃዎችን ያረጋግጡ።'
      : 'Editorial research draft. Verify the applicable official instructions, form screenshots and steps before publication.',
    sources: [
      {
        id: source,
        title: am ? 'ይፋዊ ምንጭ' : 'Official scholarship source',
        url,
        verifiedOn: null,
      },
    ],
    stages: titles.map((title) => ({
      title,
      description: '',
      conditions: [],
      steps: [
        {
          title,
          instructions: '',
          field: '',
          example: '',
          officialUrl: null,
          required: true,
          conditions: [],
          dependsOn: [],
          sourceIds: [source],
          media: [],
          fee: null,
          deadline: null,
          reviewed: false,
        },
      ],
    })),
  });
}
export async function prepareCoverage(actor: string | null) {
  // Advisory lock prevents concurrent preparation from creating duplicate scaffolds.
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('roadmap-coverage'))`,
    );
    const cycles = (
      await tx.execute<{
        id: string;
        locale: 'en' | 'am';
        title: string;
        country: string;
        url: string;
      }>(
        sql`SELECT c.id,loc.locale,COALESCE(t.title,s.slug) AS title,s.destination_country AS country,c.official_url AS url FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id CROSS JOIN (VALUES('en'),('am')) loc(locale) LEFT JOIN app.cycle_translations t ON t.cycle_id=c.id AND t.locale=loc.locale WHERE NOT EXISTS(SELECT 1 FROM app.roadmap_links l JOIN app.roadmaps r ON r.id=l.roadmap_id WHERE l.cycle_id=c.id AND r.locale=loc.locale AND r.state<>'archived') ORDER BY c.id,loc.locale LIMIT 100`,
      )
    ).rows;
    const records = cycles.map((c) => ({
      id: randomUUID(),
      cycle: c.id,
      title: c.title,
      locale: c.locale,
      country: c.country,
      document: researchTemplate(c.title, c.locale, c.country, [c.id], c.url),
    }));
    if (records.length) {
      const data = JSON.stringify(records);
      await tx.execute(
        sql`INSERT INTO app.roadmaps(id,title,locale,country,draft) SELECT id,title,locale,country,document FROM jsonb_to_recordset(${data}::jsonb) AS records(id uuid,title text,locale text,country text,document jsonb)`,
      );
      await tx.execute(
        sql`INSERT INTO app.roadmap_links(roadmap_id,cycle_id) SELECT id,cycle FROM jsonb_to_recordset(${data}::jsonb) AS records(id uuid,cycle uuid)`,
      );
      await tx.execute(
        sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'roadmap.coverage.prepared','roadmap','catalogue')`,
      );
    }
    return { saved: true, more: records.length === 100 };
  });
}
export async function requestCoverage(actor: string) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('roadmap-coverage-job'))`,
    );
    const [existing] = (
      await tx.execute<{ id: string }>(
        sql`SELECT id FROM app.outbox_jobs WHERE kind='roadmap_coverage' AND completed_at IS NULL AND attempts<5 LIMIT 1`,
      )
    ).rows;
    if (existing) return existing;
    return (
      await tx.execute<{ id: string }>(
        sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('roadmap_coverage',${'roadmap-coverage:' + randomUUID()},${JSON.stringify({ actorId: actor })}::jsonb) RETURNING id`,
      )
    ).rows[0];
  });
}
export async function processCoverage(actor: string, job: string) {
  const [permission] = (
    await db.execute<{ allowed: boolean }>(
      sql`SELECT app.has_permission(${actor},'roadmaps.edit') AND app.has_permission(${actor},'roadmaps.read') AND app.has_permission(${actor},'staff.enter') AND NOT EXISTS(SELECT 1 FROM app.user_controls WHERE user_id=${actor} AND status<>'active') AS allowed`,
    )
  ).rows;
  if (!permission.allowed) throw new Error('Editor no longer has access.');
  await seedRoadmapGuidanceDrafts();
  if ((await prepareCoverage(actor)).more)
    await db.execute(
      sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES('roadmap_coverage',${'roadmap-coverage-next:' + job},${JSON.stringify({ actorId: actor })}::jsonb) ON CONFLICT DO NOTHING`,
    );
}
export async function createUsTemplate(actor: string) {
  return saveRoadmap(
    researchTemplate(
      'US application and embassy reference',
      'en',
      'US',
      [],
      'https://travel.state.gov/',
      true,
    ),
    actor,
  );
}
