'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/api/auth';
import type { Locale } from '@/i18n/messages';

export function useSignOut(locale: Locale) {
  const client = useQueryClient(), router = useRouter();
  return useMutation({
    mutationFn: async () => {
      const result = await authClient.signOut();
      if (result.error) throw new Error('Sign-out failed.');
    },
    onSuccess: async () => {
      window.dispatchEvent(new Event('schoaid:account-reset'));
      // Stop in-flight account requests before clearing private data on logout.
      await client.cancelQueries();
      client.clear();
      router.replace(`/${locale}`);
      router.refresh();
    },
  });
}
