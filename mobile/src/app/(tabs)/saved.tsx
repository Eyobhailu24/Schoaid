import { PageNavigation } from '../../components/ui/page-navigation';
import { usePagedList } from '../../lib/query/use-paged-list';
import { FlatList, Text } from 'react-native';
import { router } from 'expo-router';
import { Action, Loading, Screen, useStyles } from '../../components/ui/elements';
import { ListingCard } from '../../features/catalog/components/listing-card';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
import type { Listing } from '../../lib/api/types';
export default function Saved() {
  const styles = useStyles();
  const { locale, t } = useLocale();
  const session = auth.useSession();
  const user = session.data?.user.id;
  const saved = usePagedList<Listing>(
    ['account', user, 'saved', locale],
    `/saved?locale=${locale}`,
    !!user,
  );
  if (session.isPending)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!user)
    return (
      <Screen>
        <Action label={t.signIn} onPress={() => router.navigate('/account')} />
      </Screen>
    );
  return (
    <FlatList
      key={saved.page}
      style={styles.screen}
      contentContainerStyle={styles.stack}
      data={saved.data?.items ?? []}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ListingCard item={item} />}
      ListFooterComponent={
        <PageNavigation data={saved.data} pending={saved.isFetching} onPage={saved.setPage} />
      }
      ListEmptyComponent={
        saved.isPending ? (
          <Loading />
        ) : saved.isError ? (
          <Action label={t.error} onPress={() => void saved.refetch()} />
        ) : (
          <Text style={styles.body}>{t.empty}</Text>
        )
      }
    />
  );
}
