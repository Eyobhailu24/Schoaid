import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';

export async function billingOperations(){
 const [adjustments,reconciliation,orders]=await Promise.all([
  db.execute(sql`SELECT a.id,a.order_id AS "orderId",a.kind,a.reference,a.amount::text,a.currency,a.note,a.created_at AS "createdAt",
   u.name AS customer FROM app.payment_adjustments a JOIN public."user" u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 100`),
  db.execute(sql`SELECT r.*,o.order_ref AS ref FROM app.payment_reconciliation r JOIN app.payment_orders o ON o.id=r.order_id ORDER BY (r.status='open') DESC,r.created_at DESC LIMIT 100`),
  db.execute(sql`SELECT id,order_ref AS ref,expected_amount_minor::text AS amount,currency FROM app.payment_orders WHERE status='paid' ORDER BY created_at DESC LIMIT 100`),
 ]);
 return {adjustments:adjustments.rows,reconciliation:reconciliation.rows,orders:orders.rows};
}
export async function recordAdjustment(orderId:string,actor:string,kind:'refund'|'reversal',reference:string,note:string){
 await db.transaction(async tx=>{
  const [order]=(await tx.execute<{customer_id:string;expected_amount_minor:string;currency:string;status:string}>(sql`SELECT * FROM app.payment_orders WHERE id=${orderId} FOR UPDATE`)).rows;
  if(!order || !['paid','refunded'].includes(order.status))throw new HTTPException(409,{message:'Choose a settled payment.'});
  if(order.customer_id===actor)throw new HTTPException(403,{message:'Another administrator must record this adjustment.'});
  const [existing]=(await tx.execute<{order_id:string}>(sql`SELECT order_id FROM app.payment_adjustments WHERE reference=${reference}`)).rows;
  if(existing){
   if(existing.order_id!==orderId)throw new HTTPException(409,{message:'That adjustment reference is already used.'});
   return;
  }
  if(order.status==='refunded')throw new HTTPException(409,{message:'This payment already has an adjustment.'});
  await tx.execute(sql`INSERT INTO app.payment_adjustments(order_id,user_id,kind,reference,amount,currency,note,actor_id)
   VALUES(${orderId},${order.customer_id},${kind},${reference},${order.expected_amount_minor},${order.currency},${note},${actor})`);
  await tx.execute(sql`UPDATE app.payment_orders SET status='refunded' WHERE id=${orderId}`);
  await tx.execute(sql`UPDATE app.plan_access_grants SET revoked_at=now() WHERE telebirr_order_id=${orderId}`);
  await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id,details)
    VALUES(${actor},${'payment.'+kind},'payment_order',${orderId},jsonb_build_object('merchantReference',${reference}::text))`);
  await tx.execute(sql`INSERT INTO app.outbox_jobs(kind,idempotency_key,payload) VALUES
    ('payment_notice',${'adjustment:'+orderId},jsonb_build_object('userId',${order.customer_id}::text,'orderRef',${reference}::text,'status',${kind}::text)) ON CONFLICT DO NOTHING`);
 });
}
export async function resolveReconciliation(id:string,actor:string,resolution:string){
 await db.transaction(async tx=>{
  const result=await tx.execute(sql`UPDATE app.payment_reconciliation SET status='resolved',resolution=${resolution},resolved_by=${actor} WHERE id=${id} AND status='open' RETURNING id`);
  if(!result.rows.length)throw new HTTPException(409,{message:'This item is already resolved.'});
  await tx.execute(sql`INSERT INTO app.audit_log(actor_user_id,action,target_type,target_id) VALUES(${actor},'payment.reconciled','reconciliation',${id})`);
 });
}
