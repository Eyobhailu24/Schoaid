import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { auth } from '../api/auth';
import { api } from '../api/client';
import type { Account } from '../api/types';
import { useScreenActive } from './use-screen-active';
export function useAccount() {
  const session = auth.useSession();
  const user = session.data?.user;
  const query = useQuery({
    queryKey: ['account', user?.id, 'me'],
    queryFn: ({ signal }) => api<Account>('/me', { signal }),
    enabled: !!user,
  });
  return { ...query, user, sessionPending: session.isPending };
}
export function useRemote<T>(path: string, enabled = true, privateData = true) {
  const active = useScreenActive(),
    user = auth.useSession().data?.user.id;
  return useQuery({
    queryKey: privateData ? ['account', user, path] : ['public', path],
    enabled: active && enabled && (!privateData || !!user),
    queryFn: ({ signal }) => api<T>(path, { signal }),
  });
}
export function useSave<T = unknown>(path: string, method = 'POST') {
  const client = useQueryClient(),
    user = auth.useSession().data?.user.id;
  return useMutation({
    mutationFn: (body: T) =>
      api<unknown>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['account', user] });
      if (path.startsWith('/admin/')) await client.invalidateQueries({ queryKey: ['public'] });
    },
  });
}
