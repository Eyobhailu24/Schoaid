'use client';
import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '@/lib/api/client';
import type { Account } from '@/lib/api/types';

export function useAccount() {
  return useQuery({
    queryKey: ['account'],
    queryFn: async ({ signal }) => {
      try {
        return await api<Account>('/me', { signal });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
}
