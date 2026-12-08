import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { db } from '../../db/client.ts';
import { listPage,type ListQuery } from '../../routes/list.ts';
function paymentSource(canRead: boolean) {
    return sql `SELECT p.id,p.order_id AS "orderId",CASE WHEN ${canRead} THEN p.submitted_ref END AS "submittedRef",CASE WHEN ${canRead} THEN p.file_id END AS "fileId",
 p.status,p.review_reason AS reason,CASE WHEN ${canRead} THEN p.extracted_fields END AS fields,o.order_ref AS ref,o.expected_amount_minor::text AS amount,o.currency,u.name AS customer,p.created_at AS "createdAt",
 CASE WHEN p.status IN ('auto_check','submitted','needs_review') THEN 'review' WHEN p.status='needs_new_proof' THEN 'waiting' ELSE 'resolved' END AS queue
 FROM app.payment_proofs p JOIN app.payment_orders o ON o.id=p.order_id JOIN public."user" u ON u.id=o.customer_id`;
}
export function listPayments(query: ListQuery, queue: string, canRead: boolean) { return listPage(sql `SELECT * FROM (${paymentSource(canRead)}) records WHERE queue=${queue}`, query, ['customer', 'ref', 'createdAt', 'status'], ['customer', 'ref', 'submittedRef'], 'status'); }
export async function readPayment(id: string, canRead: boolean) { const [item] = (await db.execute(sql `SELECT * FROM (${paymentSource(canRead)}) records WHERE id=${id}`)).rows; if (!item)
    throw new HTTPException(404, { message: 'Payment not found.' }); return item; }
