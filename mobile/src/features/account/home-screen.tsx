import { SignOut } from './sign-out';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { Action, Card, Hero, Loading, Notice, Screen } from '../../components/ui/elements';
import { useAccount } from '../../lib/query/remote';
import { useLocale } from '../../lib/query/provider';
import { auth } from '../../lib/api/auth';
import { common } from '../../i18n/common';
import { useQueryClient } from '@tanstack/react-query';
import { SignInScreen } from './sign-in-screen';
export function HomeScreen() {
  const { locale, t: labels } = useLocale(),
    t = common[locale],
    account = useAccount(),
    client = useQueryClient();
  if (account.sessionPending)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!account.user) return <SignInScreen />;
  return (
    <Screen>
      <Hero title={t.mySpace} body={account.user.name} />
      <Card>
        {account.data?.staff && (
          <Action
            label={t.admin}
            icon="shield-checkmark-outline"
            onPress={() => router.push('/admin')}
          />
        )}
        <Action
          label={labels.saved}
          icon="bookmark-outline"
          outline
          onPress={() => router.push('/(tabs)/saved')}
        />
        <Action
          label={labels.applications}
          icon="clipboard-outline"
          outline
          onPress={() => router.push('/(tabs)/applications')}
        />
        <Action
          label={labels.reviews}
          icon="document-text-outline"
          outline
          onPress={() => router.push('/reviews')}
        />
        <Action
          label={t.billing}
          icon="card-outline"
          outline
          onPress={() => router.push('/billing')}
        />
      </Card>
      <Card>
        <Action
          label={t.profile}
          icon="person-outline"
          outline
          onPress={() => router.push('/profile')}
        />
        <Action
          label={t.help}
          icon="chatbubble-outline"
          outline
          onPress={() => router.push('/ask')}
        />
        <Action
          label={t.support}
          icon="help-circle-outline"
          outline
          onPress={() => router.push('/support')}
        />
        <SignOut />
      </Card>
      <Notice error={account.error} />
    </Screen>
  );
}
