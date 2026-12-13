import { useState } from 'react';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { api } from '../api/client';
import type { Page } from '../api/pagination';
import { useScreenActive } from './use-screen-active';

export function usePagedList<T>(key: QueryKey, path: string, enabled = true) {
  const active = useScreenActive();
  const scope = JSON.stringify(key);
  const [selection, setSelection] = useState({ scope, page: 1 });
  const page = selection.scope === scope ? selection.page : 1;
  const query = useQuery({
    queryKey: [...key, 'page', page],
    enabled: enabled && active,
    staleTime: 15000,
    queryFn: async ({ signal }) => {
      const result = await api<Page<T>>(path + (path.includes('?') ? '&' : '?') + 'page=' + page, {
        signal,
      });
      return { ...result, hasNext: result.hasNext ?? result.page * result.pageSize < result.total };
    },
  });
  return { ...query, page, setPage: (next: number) => setSelection({ scope, page: next }) };
}
