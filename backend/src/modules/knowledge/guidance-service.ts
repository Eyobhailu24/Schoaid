import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
import { destination } from './destinations.ts';
export const guidanceInput=z.object({locale:z.enum(['en','am']),title:z.string().trim().min(3).max(160),body:z.string().trim().min(10).max(5000),keywords:z.string().trim().max(1200).default(''),destination});
export const guidanceEdit=guidanceInput.extend({version:z.number().int().positive()});
export const guidanceVersion=z.object({version:z.number().int().positive()});
export function guidanceList(query:ListQuery){return listPage(sql`SELECT id,title,locale,state,revision,updated_at AS "updatedAt" FROM app.platform_guidance`,query,['title','locale','state','updatedAt'],['title','keywords','body'],'state');}
export async function readGuidance(id:string){const [item]=(await db.execute(sql`SELECT id,title,body,keywords,locale,destination,state,revision,version,published_at AS "publishedAt",updated_at AS "updatedAt" FROM app.platform_guidance WHERE id=${id}`)).rows;if(!item)throw new HTTPException(404,{message:'Guidance not found.'});return item;}
export async function saveGuidance(value:z.infer<typeof guidanceInput>,actor:string,id?:string,version?:number){
 return db.transaction(async tx=>{
  const [item]=(id?await tx.execute<{id:string}>(sql`UPDATE app.platform_guidance SET title=${value.title},body=${value.body},keywords=${value.keywords},destination=${value.destination},locale=${value.locale},state=CASE WHEN state='archived' THEN 'archived' ELSE 'draft' END,version=version+1,updated_at=now() WHERE id=${id} AND version=${version??0} AND locale=${value.locale} RETURNING id`):await tx.execute<{id:string}>(sql`INSERT INTO app.platform_guidance(title,body,keywords,destination,locale) VALUES(${value.title},${value.body},${value.keywords},${value.destination},${value.locale}) RETURNING id`)).rows;
  if(!item)throw new HTTPException(409,{message:'This guidance changed. Reload the page before saving.'});
  await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'knowledge.guidance_saved','platform_guidance',${item.id})`);return item;
 });
}
export async function guidanceAction(id:string,action:'publish'|'archive'|'delete',version:number,actor:string){
 await db.transaction(async tx=>{
  const [item]=(await tx.execute<{state:string;published:unknown}>(sql`SELECT state,published FROM app.platform_guidance WHERE id=${id} AND version=${version} FOR UPDATE`)).rows;
  if(!item)throw new HTTPException(409,{message:'This guidance changed. Reload the page before continuing.'});
  if(action==='delete'){
   if(item.published&&item.state!=='archived')throw new HTTPException(409,{message:'Archive published guidance before deleting it.'});
   await tx.execute(sql`DELETE FROM app.platform_guidance WHERE id=${id}`);
  }else if(action==='archive')await tx.execute(sql`UPDATE app.platform_guidance SET state='archived',version=version+1,updated_at=now() WHERE id=${id}`);
  else await tx.execute(sql`UPDATE app.platform_guidance SET state='published',revision=revision+1,version=version+1,published_at=now(),updated_at=now(),published=jsonb_build_object('title',title,'body',body,'keywords',keywords,'destination',destination) WHERE id=${id}`);
  await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},${'knowledge.guidance_'+action},'platform_guidance',${id})`);
 });
}
