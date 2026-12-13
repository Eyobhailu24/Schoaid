import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Action, Notice } from '../../components/ui/elements';
import { auth } from '../../lib/api/auth';
import { authAction } from './api';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
export function SignOut() {
  const { locale } = useLocale(),
    client = useQueryClient(),
    write = useMutation({
      mutationFn: () => authAction(auth.signOut()),
      onSuccess: async () => {
        await client.cancelQueries();
        client.clear();
        router.replace('/');
      },
    });
  return (
    <>
      <Action
        label={common[locale].signOut}
        outline
        icon="log-out-outline"
        disabled={write.isPending}
        onPress={() => write.mutate()}
      />
      <Notice error={write.error} />
    </>
  );
}
