import { sql } from 'drizzle-orm';
import { listPage,type ListQuery } from '../../routes/list.ts';
export function listCatalog(query: ListQuery) {
    return listPage(sql `SELECT c.id,s.slug,s.provider_name AS provider,s.destination_country AS country,c.cycle_key AS cycle,c.state,
 COALESCE((SELECT title FROM app.cycle_translations WHERE cycle_id=c.id AND locale='en'),s.slug) AS title
 FROM app.scholarship_cycles c JOIN app.scholarships s ON s.id=c.scholarship_id`, query, ['title', 'provider', 'country', 'cycle', 'state'], ['title', 'provider', 'country', 'cycle'], 'state');
}
