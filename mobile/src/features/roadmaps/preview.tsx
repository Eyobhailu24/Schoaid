import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { Action, Card, Notice, useStyles } from '../../components/ui/elements';
import { useRemote } from '../../lib/query/remote';
import { useLocale } from '../../lib/query/provider';
import { auth } from '../../lib/api/auth';
import { roadmapMessages } from '../../i18n/roadmaps';
import { roadmapApi } from './api';
import type { Preview } from './types';
export function RoadmapPreviews({ cycleId }: { cycleId: string }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    user = auth.useSession().data?.user.id,
    client = useQueryClient();
  const previews = useRemote<Preview[]>(
      '/scholarships/' + cycleId + '/roadmaps?locale=' + locale,
      true,
      false,
    ),
    access = useRemote<{ active: boolean }>('/roadmaps/access');
  const start = useMutation({
    mutationFn: async (id: string) => {
      const application = await roadmapApi.startApplication(cycleId, locale);
      await roadmapApi.start(application.id, id);
      return application.id;
    },
    onSuccess: (id) => {
      void client.invalidateQueries({ queryKey: ['account', user] });
      router.push('/applications/' + id + '/roadmap');
    },
  });
  return (
    <>
      <Notice error={previews.error ?? start.error} />
      {previews.data?.length === 0 && (
        <Card>
          <Text style={s.label}>{t.title}</Text>
          <Text style={s.body}>{t.notReady}</Text>
        </Card>
      )}
      {previews.data?.map((x) => (
        <Card key={x.id}>
          <Text style={s.title}>{x.title}</Text>
          <Text style={s.body}>{x.summary}</Text>
          {x.locale !== locale && <Text style={s.body}>{t.localeFallback}</Text>}
          {x.stages.map((stage) => (
            <Text key={stage.id} style={s.label}>
              {stage.title}
            </Text>
          ))}
          <Action
            label={!user ? t.signIn : access.data?.active ? t.startApplication : t.premium}
            disabled={start.isPending}
            onPress={() =>
              !user
                ? router.push('/sign-in')
                : !access.data?.active
                  ? router.push('/billing')
                  : start.mutate(x.id)
            }
          />
        </Card>
      ))}
    </>
  );
}
