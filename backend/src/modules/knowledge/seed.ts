import { sql } from 'drizzle-orm';
import { db } from '../../db/client.ts';
import { starterGuidance } from './starter-guidance.ts';
export async function seedPlatformGuidance(){
 let added=0;
 await db.transaction(async tx=>{
  for(const entry of starterGuidance)for(const locale of ['en','am'] as const){
   const [title,body,keywords]=entry[locale];
   const result=await tx.execute(sql`INSERT INTO app.platform_guidance(seed_key,locale,title,body,keywords,destination,state,revision,published_at,published)
    VALUES(${entry.key},${locale},${title},${body},${keywords},${entry.destination},'published',1,now(),${JSON.stringify({title,body,keywords,destination:entry.destination})}::jsonb)
    ON CONFLICT(seed_key,locale) DO NOTHING RETURNING id`);added+=result.rows.length;
  }
 });return added;
}
export async function seedRoadmapGuidanceDrafts(){
 const entry=starterGuidance.find(item=>item.key==='roadmaps')!;
 for(const locale of ['en','am'] as const){const [title,body,keywords]=entry[locale];await db.execute(sql`INSERT INTO app.platform_guidance(seed_key,locale,title,body,keywords,destination) VALUES(${entry.key},${locale},${title},${body},${keywords},${entry.destination}) ON CONFLICT(seed_key,locale) DO NOTHING`);}
}
