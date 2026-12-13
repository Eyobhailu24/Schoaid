import { prepareCoverage } from '../modules/roadmaps/templates.ts';
import { pool } from '../db/client.ts';
import { seedRoadmapGuidanceDrafts } from '../modules/knowledge/seed.ts';
try {
  await seedRoadmapGuidanceDrafts();
  while ((await prepareCoverage(null)).more) {
    /* Process the next bounded batch. */
  }
  console.log(
    'Missing English and Amharic catalogue research drafts prepared. Nothing was published.',
  );
} finally {
  await pool.end();
}
