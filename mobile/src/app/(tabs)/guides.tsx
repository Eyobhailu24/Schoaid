import { Text } from 'react-native';
import { router } from 'expo-router';
import { RecordList } from '../../components/ui/record-list';
import { Action, Badge, Card, useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import type { Guide } from '../../lib/api/types';
export default function Guides() {
  const { locale, t } = useLocale(),
    s = useStyles();
  return (
    <RecordList<Guide>
      title={t.guides}
      path={'/guides?locale=' + locale}
      privateData={false}
      idOf={(x) => x.slug}
      renderItem={(x) => (
        <Card>
          <Badge label={x.level === 'premium' ? t.premium : t.free} />
          <Text style={s.title}>{x.title}</Text>
          <Action label={t.more} outline onPress={() => router.push('/guide/' + x.slug)} />
        </Card>
      )}
    />
  );
}
