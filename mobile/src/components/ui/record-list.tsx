import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Text, View } from 'react-native';
import { usePagedList } from '../../lib/query/use-paged-list';
import { useDebouncedValue } from '../../lib/query/use-debounced-value';
import { auth } from '../../lib/api/auth';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
import { Action, Field, Hero, Loading, useStyles, type IconName } from './elements';
import { Select } from './select';
import { PageNavigation } from './page-navigation';
export function RecordList<T>({
  title,
  intro,
  icon,
  path,
  privateData = true,
  enabled = true,
  header,
  renderItem,
  idOf,
  sorts,
  search = false,
  statuses,
}: {
  title: string;
  intro?: string;
  icon?: IconName;
  path: string;
  privateData?: boolean;
  enabled?: boolean;
  header?: ReactNode;
  renderItem: (item: T) => ReactNode;
  idOf: (item: T) => string;
  sorts?: { value: string; label: string }[];
  search?: boolean;
  statuses?: { value: string; label: string }[];
}) {
  const s = useStyles(),
    { locale } = useLocale(),
    t = common[locale],
    user = auth.useSession().data?.user.id;
  const [q, setQ] = useState(''),
    [sort, setSort] = useState(sorts?.[0]?.value ?? ''),
    [direction, setDirection] = useState('asc'),
    [status, setStatus] = useState('');
  const term = useDebouncedValue(q);
  const parameters = new URLSearchParams();
  if (search) parameters.set('q', term);
  if (sort) {
    parameters.set('sort', sort);
    parameters.set('direction', direction);
  }
  if (status) parameters.set('status', status);
  const source = path + (path.includes('?') ? '&' : '?') + parameters;
  const query = usePagedList<T>(
    privateData ? ['account', user, source] : ['public', source],
    source,
    enabled && (!privateData || !!user),
  );
  const list = useRef<FlatList<T>>(null);
  useEffect(
    () => list.current?.scrollToOffset({ offset: 0, animated: false }),
    [query.page, source],
  );
  return (
    <FlatList
      ref={list}
      data={query.data?.items ?? []}
      keyExtractor={idOf}
      style={s.screen}
      contentContainerStyle={s.stack}
      initialNumToRender={8}
      maxToRenderPerBatch={10}
      windowSize={5}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      ListHeaderComponent={
        <View style={{ gap: 16 }}>
          <Hero title={title} body={intro} icon={icon} />
          {header}
          {search && (
            <Field
              accessibilityLabel={t.search}
              placeholder={t.search}
              value={q}
              onChangeText={setQ}
              maxLength={150}
            />
          )}
          {sorts && (
            <View style={{ gap: 12 }}>
              <Select
                label={t.sort}
                value={sort}
                options={sorts}
                onChange={(x) => setSort(String(x))}
              />
              <Select
                label={t.sort}
                value={direction}
                options={[
                  { value: 'asc', label: t.ascending },
                  { value: 'desc', label: t.descending },
                ]}
                onChange={(x) => setDirection(String(x))}
              />
            </View>
          )}
          {statuses && (
            <Select
              label={t.status}
              value={status}
              options={[{ value: '', label: t.all }, ...statuses]}
              onChange={(x) => setStatus(String(x))}
            />
          )}
        </View>
      }
      renderItem={({ item }) => <>{renderItem(item)}</>}
      ListEmptyComponent={
        query.isPending && enabled ? (
          <Loading />
        ) : query.error ? (
          <Action label={t.retry} onPress={() => void query.refetch()} />
        ) : (
          <Text style={s.body}>{t.empty}</Text>
        )
      }
      ListFooterComponent={
        <PageNavigation data={query.data} pending={query.isFetching} onPage={query.setPage} />
      }
    />
  );
}
