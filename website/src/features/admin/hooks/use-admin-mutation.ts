'use client';
import { api } from '@/lib/api/client';
import { useMutation,useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
export function useAdminMutation() {
    const client = useQueryClient(), router = useRouter();
    return useMutation({
        mutationFn: ({ path, method = 'PUT', value }: {
            path: string;
            method?: string;
            value?: unknown;
        }) => api<{
            id?: string;
        }>(path, { method, ...(value === undefined ? {} : { body: JSON.stringify(value) }) }),
        onSuccess: async () => { await client.invalidateQueries(); router.refresh(); },
    });
}
