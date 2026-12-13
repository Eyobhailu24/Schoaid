import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Text } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Action, Card, Hero, Loading, Screen, useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
import type { Listing } from '../../lib/api/types';
import { RoadmapPreviews } from '../../features/roadmaps/preview';
export default function Opportunity() {
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { locale, t } = useLocale();
  const session = auth.useSession();
  const user = session.data?.user.id;
  const client = useQueryClient();
  const [notice, setNotice] = useState('');
  const query = useQuery({
    queryKey: ['scholarship', id, locale],
    queryFn: ({ signal }) => api<Listing>(`/scholarships/${id}?locale=${locale}`, { signal }),
  });
  const saved = useQuery({
    queryKey: ['account', user, 'activity', id],
    queryFn: ({ signal }) =>
      api<{ saved: boolean; applicationId: string | null }>(`/scholarships/${id}/activity`, {
        signal,
      }),
    enabled: !!user,
  });
  const match = useQuery({
    queryKey: ['account', user, 'match', id],
    enabled: !!user,
    queryFn: () =>
      api<{ fit: string; checks: { value: string; status: string; url: string }[] }>(
        `/scholarships/${id}/match?locale=${locale}`,
      ),
  });
  const isSaved = saved.data?.saved ?? false;
  const action = useMutation({
    mutationFn: (type: 'start' | 'saved') =>
      type === 'start'
        ? api<{ id: string }>('/applications', {
            method: 'POST',
            body: JSON.stringify({ cycleId: id }),
          })
        : api(`/saved/${id}`, { method: 'PUT', body: JSON.stringify({ saved: !isSaved }) }),
    onError: (error) => setNotice(error.message),
    onSuccess: async (result, type) => {
      await client.invalidateQueries({ queryKey: ['account', user, 'activity', id] });
      await client.invalidateQueries({
        queryKey: ['account', user, type === 'start' ? 'applications' : 'saved'],
      });
      if (type === 'start' && result && typeof result === 'object' && 'id' in result)
        router.navigate({ pathname: '/applications', params: { application: String(result.id) } });
    },
  });
  const item = query.data;
  if (query.isPending)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (!item)
    return (
      <Screen>
        <Action label={t.error} onPress={() => void query.refetch()} />
      </Screen>
    );
  const date = item.deadline
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(item.deadline + 'T00:00:00Z'),
      )
    : t.check;
  return (
    <Screen>
      <Hero title={item.title} body={`${item.providerName} · ${t.status[item.status]}`} />
      <Card>
        <Text style={styles.accent}>
          {t.funding[item.funding]} · {item.degrees.map((degree) => t.degrees[degree]).join(' / ')}
        </Text>
        <Text style={styles.body}>{item.summary}</Text>
        <Text style={styles.body}>{item.eligibility}</Text>
        <Text style={styles.body}>{item.fundingDetails}</Text>
        <Text style={styles.label}>{t.deadline}</Text>
        <Text style={styles.body}>{date}</Text>
      </Card>
      {match.data && (
        <Card>
          <Text style={styles.label}>{locale === 'am' ? 'የመገለጫ ተዛማጅነት' : 'Profile fit'}</Text>
          <Text style={styles.body}>{match.data.fit}</Text>
          {match.data.checks.map((check, index) => (
            <Text key={index} style={styles.body}>
              {check.value} · {check.status}
            </Text>
          ))}
          <Action
            label={locale === 'am' ? 'መገለጫ አስተካክል' : 'Edit study profile'}
            outline
            onPress={() => router.push('/account/study')}
          />
        </Card>
      )}
      {notice && (
        <Text style={styles.error} accessibilityRole="alert">
          {notice}
        </Text>
      )}
      <RoadmapPreviews cycleId={id} />
      <Action
        label={t.open}
        onPress={() =>
          void Linking.openURL(item.applicationUrl ?? item.officialUrl).catch(() =>
            setNotice(t.error),
          )
        }
      />
      {user ? (
        <>
          <Action
            label={isSaved ? t.remove : t.save}
            disabled={action.isPending || saved.isPending || saved.isError}
            outline
            onPress={() => action.mutate('saved')}
          />
          <Action
            label={t.start}
            disabled={action.isPending}
            outline
            onPress={() => action.mutate('start')}
          />
        </>
      ) : (
        <Action label={t.signIn} outline onPress={() => router.navigate('/account')} />
      )}
    </Screen>
  );
}
