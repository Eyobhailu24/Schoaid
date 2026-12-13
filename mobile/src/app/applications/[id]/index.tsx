import { router, useLocalSearchParams } from 'expo-router';
import { Text } from 'react-native';
import {
  Action,
  Card,
  Hero,
  Loading,
  Notice,
  Screen,
  useStyles,
} from '../../../components/ui/elements';
import { Toggle } from '../../../components/ui/toggle';
import { useRemote, useSave } from '../../../lib/query/remote';
import { useLocale } from '../../../lib/query/provider';
import type { Page } from '../../../lib/api/pagination';
import type { Application } from '../../../lib/api/types';
import { ApplicationDetails } from '../../../features/applications/components/application-details';
import { openHelpfulLink } from '../../../lib/api/navigation';
import { roadmapMessages } from '../../../i18n/roadmaps';
export default function ApplicationPage() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { locale, t } = useLocale(),
    m = roadmapMessages[locale],
    q = useRemote<Page<Application>>(
      '/applications?locale=' + locale + '&application=' + id + '&pageSize=1',
    ),
    d = q.data?.items[0];
  return (
    <Screen>
      <Notice error={q.error} />
      {q.isPending && <Loading />}
      {d && (
        <>
          <Hero title={d.title} />
          {d.roadmapRevisionId && (
            <Action
              label={m.resume}
              icon="trail-sign-outline"
              onPress={() => router.push('/applications/' + id + '/roadmap')}
            />
          )}
          <Card>
            {d.tasks.map((task) => (
              <Task key={task.id} id={id} task={task} />
            ))}
            <ApplicationDetails
              id={id}
              notes={d.notes}
              status={d.status}
              onSaved={() => void q.refetch()}
            />
          </Card>
          <Action
            label={t.open}
            outline
            icon="open-outline"
            onPress={() => void openHelpfulLink(d.officialUrl)}
          />
          <Action
            label={m.title}
            outline
            onPress={() => router.push('/opportunity/' + d.cycleId)}
          />
        </>
      )}
    </Screen>
  );
}
function Task({ id, task }: { id: string; task: Application['tasks'][number] }) {
  const update = useSave('/applications/' + id + '/tasks/' + task.id, 'PATCH');
  return (
    <>
      <Toggle
        label={task.title}
        value={task.complete}
        disabled={update.isPending}
        onChange={(complete) => update.mutate({ complete })}
      />
      <Notice error={update.error} />
    </>
  );
}
