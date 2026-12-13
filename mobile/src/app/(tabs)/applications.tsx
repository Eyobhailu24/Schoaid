import { router } from 'expo-router';
import { Text } from 'react-native';
import { RecordList } from '../../components/ui/record-list';
import { Action, Card } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { auth } from '../../lib/api/auth';
import type { Application } from '../../lib/api/types';
export default function Applications() {
  const { locale, t } = useLocale(),
    user = auth.useSession().data?.user;
  return (
    <RecordList<Application>
      title={t.applications}
      path={'/applications?locale=' + locale}
      enabled={!!user}
      idOf={(x) => x.id}
      header={
        !user ? <Action label={t.signIn} onPress={() => router.push('/sign-in')} /> : undefined
      }
      renderItem={(item) => (
        <Card>
          <Action
            label={item.title}
            outline
            icon="clipboard-outline"
            onPress={() => router.push('/applications/' + item.id)}
          />
        </Card>
      )}
    />
  );
}
