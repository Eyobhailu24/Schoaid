import { integrationReadiness } from '../../config/integrations.ts';
import type { ListQuery } from '../../routes/list.ts';
export function listIntegrations(query: ListQuery) {
    const sort = query.sort === 'status' ? 'status' : 'name';
    const items = integrationReadiness().map(item => ({ ...item, name: item.id })).filter(item => (!query.q || item.name.toLowerCase().includes(query.q.toLowerCase())) && (!query.status || item.status === query.status))
        .sort((a, b) => (a[sort].localeCompare(b[sort]) || a.id.localeCompare(b.id)) * (query.direction === 'desc' ? -1 : 1));
    return {
        items: items.slice((query.page - 1) * query.pageSize, query.page * query.pageSize), total: items.length, page: query.page, pageSize: query.pageSize
    };
}
