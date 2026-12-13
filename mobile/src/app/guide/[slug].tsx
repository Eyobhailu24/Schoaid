import { ProtectedMedia } from '../../features/roadmaps/protected-media';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Linking, Text } from 'react-native';
import { Action, Card, Hero, Loading, Screen, useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
import type { GuideDetail } from '../../lib/api/types';
export default function GuidePage() {
  const styles = useStyles();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { locale, t } = useLocale();
  const user = auth.useSession().data?.user.id;
  const guide = useQuery({
    queryKey: ['account', user, 'guide', slug, locale],
    queryFn: ({ signal }) => api<GuideDetail>(`/guides/${slug}?locale=${locale}`, { signal }),
  });
  if (guide.isPending)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (guide.isError)
    return (
      <Screen>
        <Action label={t.error} onPress={() => void guide.refetch()} />
      </Screen>
    );
  const { data } = guide;
  return (
    <Screen>
      <Hero title={data.title} />
      {data.locked ? (
        <Card>
          <Text style={styles.body}>{t.locked}</Text>
          <Action label={t.premium} onPress={() => router.push('/billing')} />
        </Card>
      ) : (
        data.steps.map((step) => (
          <Card key={step.key}>
            <Text style={styles.label}>{step.title}</Text>
            {!!step.field && <Text style={styles.accent}>{step.field}</Text>}
            <Text style={styles.body}>{step.instructions}</Text>
            {!!step.example && (
              <Text selectable style={styles.body}>
                {step.example}
              </Text>
            )}
            {!!step.url && (
              <Action
                outline
                label={t.check}
                onPress={() => {
                  if (step.url) void Linking.openURL(step.url).catch(() => {});
                }}
              />
            )}
            {step.media?.map(m=><ProtectedMedia key={m.mediaId} attachment={m} path={'/guides/'+slug+'/media/'+m.mediaId+'?locale='+locale}/>)}
          </Card>
        ))
      )}
    </Screen>
  );
}
