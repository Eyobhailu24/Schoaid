import { sql } from 'drizzle-orm';
import { db, pool } from '../src/db/client.ts';
import { listingInput } from '../src/modules/catalog/schemas.ts';
import { writeDraft } from '../src/modules/catalog/service.ts';
import { starterCatalog } from './starter-catalog.ts';

try {
  const count = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(901240714)`);
    let inserted = 0;
    for (const record of starterCatalog) {
      const item = listingInput.parse(record);
      const existing = await tx.execute<{id:string}>(sql`
        SELECT c.id FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id = c.scholarship_id
        WHERE s.slug = ${item.slug} AND c.cycle_key = ${item.cycle}
      `);
      if(existing.rows[0]&&item.am){
        await tx.execute(sql`INSERT INTO app.cycle_translations(cycle_id,locale,title,summary,funding_details)
          VALUES(${existing.rows[0].id},'am',${item.am.title},${item.am.summary},${item.am.fundingDetails}) ON CONFLICT DO NOTHING`);
        await tx.execute(sql`UPDATE app.eligibility_rules SET definition=jsonb_set(definition,'{copy,am}',to_jsonb(${item.am.eligibility}::text))
          WHERE cycle_id=${existing.rows[0].id} AND rule_type='editorial_summary' AND definition->'copy'->>'am' IS NULL`);
      }
      if (!existing.rows.length) {
        await writeDraft(tx, item);
        inserted++;
      }
    }
    return inserted;
  });
  console.log(`Added ${count} official-source drafts. Review each cycle before publishing.`);
} finally {
  await pool.end();
}
