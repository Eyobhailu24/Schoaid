import { sql } from 'drizzle-orm';
import { listPage,type ListQuery } from '../../routes/list.ts';
export function discoveryList(kind: 'sources' | 'candidates' | 'runs', query: ListQuery) {
    if (kind === 'sources')
        return listPage(sql `SELECT id,label,url,enabled,checked_at AS "createdAt",last_error AS error FROM app.discovery_sources`, query, ['label', 'url', 'createdAt'], ['label', 'url']);
    if (kind === 'runs')
        return listPage(sql `SELECT id,started_at AS "startedAt",completed_at AS "completedAt",status,checked,errors FROM app.discovery_runs`, query, ['startedAt', 'status', 'checked', 'errors'], ['status'], 'status');
    return listPage(sql `SELECT c.id,c.title,c.link_url AS url,c.status,c.created_at AS "createdAt",s.label AS source FROM app.discovery_candidates c JOIN app.discovery_sources s ON s.id=c.source_id`, query, ['title', 'source', 'status', 'createdAt'], ['title', 'source', 'url'], 'status');
}
