import { Stack, router } from 'expo-router';
import { useAccount } from '../../lib/query/remote';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
import { Action, Loading, Notice, Screen } from '../../components/ui/elements';
export default function AdminLayout() {
  const account = useAccount(),
    { locale } = useLocale(),
    t = common[locale];
  if (account.sessionPending || (account.user && account.isPending))
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!account.user)
    return (
      <Screen>
        <Action label={t.signIn} onPress={() => router.push('/sign-in')} />
      </Screen>
    );
  if (!account.data?.staff)
    return (
      <Screen>
        <Notice error={account.error ?? t.accessDenied} />
      </Screen>
    );
  return <Stack screenOptions={{ headerShown: false }} />;
}
