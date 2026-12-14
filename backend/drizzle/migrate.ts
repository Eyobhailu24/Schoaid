import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
const connectionString = process.env.DATABASE_MIGRATION_URL?.trim() || process.env.DATABASE_URL?.trim();
if (!connectionString)
    throw new Error('Set DATABASE_URL or DATABASE_MIGRATION_URL.');
const pool = new pg.Pool({ connectionString, max: 1 });
const db = drizzle(pool);
const migrations = [
    ['0000_auth', './0000_auth.sql'],
    ['0001_domain', '../database/schema.sql'],
    ['0002_catalog', './0002_catalog.sql'],
    ['0003_services', './0003_services.sql'],
    ['0004_native_auth', './0004_native_auth.sql'],
    ['0005_completion', './0005_completion.sql'],
    ['0006_adjustment_periods', './0006_adjustment_periods.sql'],
    ['0007_admin_management', './0007_admin_management.sql'],
    ['0008_admin_plan_prices', './0008_admin_plan_prices.sql'],
    ['0009_knowledge_automation', './0009_knowledge_automation.sql'],
    ['0010_platform_guidance', './0010_platform_guidance.sql'],
    ['0011_application_roadmaps', './0011_application_roadmaps.sql'],
    ['0012_roadmap_source_versions', './0012_roadmap_source_versions.sql'],
    ['0013_store_subscriptions', './0013_store_subscriptions.sql'],
    ['0014_store_verification_order', './0014_store_verification_order.sql'],
    ['0015_native_telegram_link', './0015_native_telegram_link.sql'],
    ['0016_native_link_session', './0016_native_link_session.sql'],
    ['0017_teaching_media', './0017_teaching_media.sql'],
    ['0018_mobile_releases', './0018_mobile_releases.sql'],
] as const;
try {
    await db.transaction(async (tx) => {
        await tx.execute(sql `SELECT pg_advisory_xact_lock(901240713)`);
        await tx.execute(sql `CREATE TABLE IF NOT EXISTS public.escholar_migrations (name text PRIMARY KEY, checksum text NOT NULL)`);
        for (const [name, path] of migrations) {
            const source = (await readFile(new URL(path, import.meta.url), 'utf8')).replace(/\r\n/g, '\n');
            const checksum = createHash('sha256').update(source).digest('hex');
            const previous = await tx.execute<{
                checksum: string;
            }>(sql `SELECT checksum FROM public.escholar_migrations WHERE name = ${name}`);
            if (previous.rows[0]) {
                if (previous.rows[0].checksum !== checksum)
                    throw new Error(`Applied migration changed: ${name}`);
                continue;
            }
            await tx.execute(sql.raw(source.replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, '')));
            await tx.execute(sql `INSERT INTO public.escholar_migrations VALUES (${name}, ${checksum})`);
            console.log(`Applied ${name}`);
        }
    });
}
finally {
    await pool.end();
}
