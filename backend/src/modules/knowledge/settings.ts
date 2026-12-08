import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { knowledgeSettingsInput } from './schemas.ts';
export async function knowledgeSettings() {
  const [row]=(await db.execute<{value:unknown}>(sql`SELECT value FROM app.product_settings WHERE key='help_assistant'`)).rows;
  return knowledgeSettingsInput.parse(row?.value??{generationEnabled:true,dailyLimit:Math.min(10000,Math.max(1,Number(process.env.XKIRO_DAILY_LIMIT)||100))});
}
export async function saveKnowledgeSettings(value:ReturnType<typeof knowledgeSettingsInput.parse>,actor:string) {
  await db.transaction(async tx=>{
    await tx.execute(sql`INSERT INTO app.product_settings(key,value) VALUES('help_assistant',${JSON.stringify(value)}::jsonb) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now()`);
    await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'knowledge.settings_changed','settings','help_assistant')`);
  });
}
