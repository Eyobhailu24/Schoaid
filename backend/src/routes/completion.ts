import { Hono,type Context } from 'hono';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/client.ts';
import { endpoints,type Description } from './openapi.ts';
import { body,valid } from './input.ts';
import { requireUser } from '../middleware/session.ts';
import { contentDraft } from '../modules/content/schemas.ts';
import { contentCatalog,readContent,saveContentDraft,archiveContent } from '../modules/content/service.ts';
import { allowanceInput,regionalPriceInput,productSettings,saveAllowances,saveRegionalPrice } from '../modules/billing/settings.ts';
import { billingOperations,recordAdjustment,resolveReconciliation } from '../modules/billing/operations.ts';

export const completion=new Hono();
function route(info:Description,handler:(c:Context)=>Promise<Response>){
 endpoints.push(info);completion.on(info.method.toUpperCase(),info.path,handler);
}
const contentQuery=z.object({kind:z.enum(['guide','help']),slug:z.string().min(2).max(120),locale:z.enum(['en','am']),revision:z.coerce.number().int().positive().optional()});
route({method:'get',path:'/admin/content',summary:'List content drafts and revision history',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','catalog.read_drafts');return c.json(await contentCatalog());
});
route({method:'get',path:'/admin/content/item',summary:'Read a draft or a published content revision',query:contentQuery,authenticated:true},async c=>{
 await requireUser(c,'staff.enter','catalog.read_drafts');const q=valid(contentQuery,c.req.query());
 return c.json(await readContent(q.kind,q.slug,q.locale,q.revision));
});
route({method:'put',path:'/admin/content/draft',summary:'Save a guide or help draft',input:contentDraft,authenticated:true},async c=>{
 const user=await requireUser(c,'staff.enter','catalog.edit_drafts');
 await saveContentDraft(await body(c,contentDraft),user.id);return c.json({saved:true});
});
const archiveInput=contentQuery.omit({revision:true});
route({method:'post',path:'/admin/content/archive',summary:'Archive a guide or help article',input:archiveInput,authenticated:true},async c=>{
 const user=await requireUser(c,'staff.enter','catalog.publish');const input=await body(c,archiveInput);
 await archiveContent(input.kind,input.slug,input.locale,user.id);return c.json({archived:true});
});
route({method:'get',path:'/admin/billing/settings',summary:'Read prices and review allowances',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','billing.manage_plans');return c.json(await productSettings());
});
route({method:'put',path:'/admin/billing/allowances',summary:'Configure review allowances',input:allowanceInput,authenticated:true},async c=>{
 const user=await requireUser(c,'staff.enter','billing.manage_plans');await saveAllowances(await body(c,allowanceInput),user.id);return c.json({saved:true});
});
route({method:'put',path:'/admin/billing/prices',summary:'Configure a regional price',input:regionalPriceInput,authenticated:true},async c=>{
 const user=await requireUser(c,'staff.enter','billing.manage_plans');await saveRegionalPrice(await body(c,regionalPriceInput),user.id);return c.json({saved:true});
});
route({method:'get',path:'/admin/billing/operations',summary:'Read adjustments and reconciliation',authenticated:true},async c=>{
 await requireUser(c,'staff.enter','payments.refund');return c.json(await billingOperations());
});
const adjustment=z.object({orderId:z.uuid(),kind:z.enum(['refund','reversal']),reference:z.string().trim().min(5).max(160),note:z.string().trim().min(8).max(800),confirmed:z.literal(true)});
route({method:'post',path:'/admin/billing/adjustments',summary:'Record a full confirmed merchant refund or reversal',input:adjustment,authenticated:true},async c=>{
 const user=await requireUser(c,'staff.enter','payments.refund');const input=await body(c,adjustment);
 await recordAdjustment(input.orderId,user.id,input.kind,input.reference,input.note);return c.json({recorded:true});
});
const reconciliation=z.object({resolution:z.string().trim().min(8).max(1000)});
route({method:'post',path:'/admin/billing/reconciliation/:id',summary:'Resolve a payment reconciliation case',input:reconciliation,authenticated:true},async c=>{
 const user=await requireUser(c,'staff.enter','payments.refund');const input=await body(c,reconciliation);
 await resolveReconciliation(valid(z.uuid(),c.req.param('id')),user.id,input.resolution);return c.json({resolved:true});
});
route({method:'get',path:'/account/closure',summary:'Read your account closure request',authenticated:true},async c=>{
 const user=await requireUser(c);return c.json((await db.execute(sql`SELECT requested_at AS "requestedAt",completed_at AS "completedAt" FROM app.account_closure_requests WHERE user_id=${user.id}`)).rows[0]??null);
});
const closure=z.object({confirm:z.literal(true)});
route({method:'post',path:'/account/closure',summary:'Schedule closure of your verified account in 30 days',input:closure,authenticated:true},async c=>{
 const user=await requireUser(c);await body(c,closure);
 if(!user.emailVerified)return c.json({error:'Verify your email first.'},403);
 const recurring=await db.execute(sql`SELECT 1 FROM public.subscription WHERE "referenceId"=${user.id} AND status IN('active','trialing','past_due')`);
 if(recurring.rows.length)return c.json({error:'End your card subscription before scheduling account closure.'},409);
 const admin=await db.execute(sql`SELECT 1 FROM app.user_roles WHERE user_id=${user.id} AND role_code='admin'`);
 if(admin.rows.length)return c.json({error:'Remove your Admin role before scheduling account closure.'},409);
 await db.execute(sql`INSERT INTO app.account_closure_requests(user_id) VALUES(${user.id}) ON CONFLICT DO NOTHING`);return c.json({scheduled:true});
});
route({method:'post',path:'/account/closure/cancel',summary:'Cancel a pending account closure',authenticated:true},async c=>{
 const user=await requireUser(c);await db.execute(sql`DELETE FROM app.account_closure_requests WHERE user_id=${user.id} AND completed_at IS NULL`);return c.json({cancelled:true});
});
