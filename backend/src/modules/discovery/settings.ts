import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/client.ts';
export const discoverySettingsInput = z.object({ intervalDays: z.union([z.literal(7), z.literal(14)]), enabled: z.boolean() });
export async function discoverySettings() {
    const [row] = (await db.execute<{
        value: unknown;
    }>(sql `SELECT value FROM app.product_settings WHERE key='discovery_schedule'`)).rows;
    return discoverySettingsInput.parse(row?.value ?? { intervalDays: process.env.DISCOVERY_INTERVAL_DAYS === '14' ? 14 : 7, enabled: true });
}
export async function saveDiscoverySettings(value: z.infer<typeof discoverySettingsInput>, actor: string) {
    await db.transaction(async (tx) => {
        await tx.execute(sql `INSERT INTO app.product_settings(key,value) VALUES('discovery_schedule',${JSON.stringify(value)}::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()`);
        await tx.execute(sql `INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id,details) VALUES(${actor},'discovery.settings_changed','integration','discovery',${JSON.stringify(value)}::jsonb)`);
    });
}
