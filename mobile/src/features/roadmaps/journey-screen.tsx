import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Action,
  Badge,
  Card,
  Field,
  Hero,
  Loading,
  Notice,
  Screen,
  useStyles,
} from '../../components/ui/elements';
import { Select } from '../../components/ui/select';
import { useRemote } from '../../lib/query/remote';
import { useLocale } from '../../lib/query/provider';
import { countryOptions } from '../../i18n/locations';
import { roadmapMessages } from '../../i18n/roadmaps';
import { openHelpfulLink } from '../../lib/api/navigation';
import { roadmapApi } from './api';
import type { Answers, Journey, JourneyStep, RevisionUpdate } from './types';
import { ProtectedMedia } from './protected-media';
export function JourneyScreen({
  id,
  step,
  section,
}: {
  id: string;
  step?: string;
  section?: string;
}) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    q = useRemote<Journey>('/applications/' + id + '/roadmap' + (step ? '?step=' + step : ''));
  if (!q.data)
    return (
      <Screen>
        <Notice error={q.error} />
        {q.isPending ? (
          <Loading />
        ) : (
          <Action label={t.loadError} onPress={() => void q.refetch()} />
        )}
      </Screen>
    );
  const d = q.data;
  const selected = d.document.stages.flatMap((x) => x.steps).find((x) => x.id === step);
  return (
    <Screen scrollKey={step ?? section ?? id}>
      <Hero
        title={selected?.title ?? d.document.title}
        body={selected ? undefined : d.document.summary}
      />
      {!d.active && (
        <Card>
          <Text style={s.body}>{t.expired}</Text>
          <Action label={t.premium} onPress={() => router.push('/billing')} />
        </Card>
      )}
      {d.archived && <Text style={s.body}>{t.archivedHelp}</Text>}
      {d.sourceWarnings.length > 0 && <Text style={s.body}>{t.sourceReview}</Text>}
      <Notice error={q.error} />
      {section === 'details' ? (
        <RouteDetails key={d.version} data={d} />
      ) : section === 'update' ? (
        <ReviewUpdate data={d} />
      ) : selected ? (
        <StepContent key={selected.id + ':' + d.version} data={d} step={selected} />
      ) : (
        <>
          <View style={s.row}>
            <Action
              label={t.details}
              outline
              onPress={() => router.push('/applications/' + id + '/roadmap/details')}
            />
            {d.active &&
              d.latestRevisionId &&
              d.latestRevisionId !== d.revisionId &&
              !d.archived && (
                <Action
                  label={t.updateAvailable}
                  outline
                  onPress={() => router.push('/applications/' + id + '/roadmap/update')}
                />
              )}
          </View>
          {d.resumeStepId && (
            <Action
              label={t.resume}
              onPress={() =>
                router.push('/applications/' + id + '/roadmap/steps/' + d.resumeStepId)
              }
            />
          )}
          {d.document.stages.map((stage) => (
            <Card key={stage.id}>
              <Text style={s.title}>{stage.title}</Text>
              {stage.description && <Text style={s.body}>{stage.description}</Text>}
              {stage.steps.map((x) => (
                <View key={x.id} style={{ gap: 8 }}>
                  <Action
                    label={x.title}
                    outline
                    icon={
                      x.progress.status === 'complete'
                        ? 'checkmark-circle-outline'
                        : 'ellipse-outline'
                    }
                    onPress={() => router.push('/applications/' + id + '/roadmap/steps/' + x.id)}
                  />
                  {x.applicability !== 'required' && (
                    <Text style={s.body}>{t[x.applicability]}</Text>
                  )}
                </View>
              ))}
            </Card>
          ))}
          {d.retiredProgress.length > 0 && (
            <Card>
              <Text style={s.label}>{t.retired}</Text>
              {d.retiredProgress.map((x) => (
                <View key={x.stepId}>
                  <Text style={s.label}>{x.title}</Text>
                  <Text style={s.body}>{x.note}</Text>
                </View>
              ))}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
function StepContent({ data, step }: { data: Journey; step: JourneyStep }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    client = useQueryClient(),
    [note, setNote] = useState(step.progress.note),
    [status, setStatus] = useState(step.progress.status);
  const save = useMutation({
    mutationFn: () => roadmapApi.progress(data.applicationId, step.id, data.version, status, note),
    onSuccess: () => client.invalidateQueries({ queryKey: ['account'] }),
  });
  const eligible = step.applicability === 'required';
  return (
    <>
      <Card>
        <Badge label={t[step.progress.status]} />
        {step.applicability !== 'required' && <Text style={s.body}>{t[step.applicability]}</Text>}
        {step.instructions && (
          <Text selectable style={s.body}>
            {step.instructions}
          </Text>
        )}
        {step.field && (
          <>
            <Text style={s.label}>{t.field}</Text>
            <Text style={s.body}>{step.field}</Text>
          </>
        )}
        {step.example && (
          <>
            <Text style={s.label}>{t.example}</Text>
            <Text selectable style={s.body}>
              {step.example}
            </Text>
          </>
        )}
        {step.fee && (
          <Text style={s.body}>
            {t.fee}:{' '}
            {new Intl.NumberFormat(locale, {
              style: 'currency',
              currency: step.fee.currency,
            }).format(
              step.fee.amountMinor /
                10 **
                  new Intl.NumberFormat('en', {
                    style: 'currency',
                    currency: step.fee.currency,
                  }).resolvedOptions().maximumFractionDigits!,
            )}{' '}
            {step.fee.note}
          </Text>
        )}
        {step.deadline && (
          <Text style={s.body}>
            {t.deadline}:{' '}
            {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
              new Date(step.deadline + 'T00:00:00Z'),
            )}
          </Text>
        )}
        {step.officialUrl && (
          <Action
            label={t.openForm}
            icon="open-outline"
            outline
            onPress={() => void openHelpfulLink(step.officialUrl!)}
          />
        )}
        {step.dependsOn?.map((dep) => {
          const prerequisite = data.document.stages
            .flatMap((x) => x.steps)
            .find((x) => x.id === dep);
          return prerequisite ? (
            <Action
              key={dep}
              label={prerequisite.title}
              outline
              onPress={() =>
                router.push('/applications/' + data.applicationId + '/roadmap/steps/' + dep)
              }
            />
          ) : null;
        })}
      </Card>
      {step.media?.map((x) => (
        <ProtectedMedia
          key={x.mediaId}
          attachment={x}
          path={
            '/applications/' +
            data.applicationId +
            '/roadmap/media/' +
            x.mediaId +
            '?revision=' +
            data.revisionId
          }
        />
      ))}
      {step.sourceIds?.map((id) => {
        const x = data.document.sources?.find((s) => s.id === id);
        return x ? (
          <Card key={id}>
            <Text style={s.label}>{x.title}</Text>
            {x.verifiedOn && (
              <Text style={s.body}>
                {t.sourceDate}:{' '}
                {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
                  new Date(x.verifiedOn + 'T00:00:00Z'),
                )}
              </Text>
            )}
            <Action label={t.openForm} outline onPress={() => void openHelpfulLink(x.url)} />
          </Card>
        ) : null;
      })}
      <Card>
        <Field label={t.note} multiline value={note} onChangeText={setNote} maxLength={3000} />
        <Text style={s.body}>{t.notesHelp}</Text>
        {data.active && (
          <Select
            label={t.progress}
            value={status}
            options={[
              { value: 'pending', label: t.pending },
              { value: 'complete', label: t.complete, disabled: !eligible },
              { value: 'skipped', label: t.skip, disabled: !eligible || step.required !== false },
            ]}
            onChange={(x) => setStatus(x as typeof status)}
          />
        )}
        <Action label={t.saveProgress} disabled={save.isPending} onPress={() => save.mutate()} />
        <Notice error={save.error} success={save.isSuccess ? t.progressSaved : undefined} />
        {data.active && eligible && (
          <Action
            label={t.ask}
            outline
            icon="chatbubble-outline"
            onPress={() =>
              router.push({
                pathname: '/ask',
                params: { application: data.applicationId, step: step.id },
              })
            }
          />
        )}
      </Card>
    </>
  );
}
function RouteDetails({ data }: { data: Journey }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    client = useQueryClient(),
    [answers, setAnswers] = useState(data.answers);
  const save = useMutation({
    mutationFn: () => roadmapApi.answers(data.applicationId, data.version, answers),
    onSuccess: () => client.invalidateQueries({ queryKey: ['account'] }),
  });
  return (
    <Card>
      <Text style={s.body}>{t.detailsHelp}</Text>
      {(['citizenship', 'residence', 'degree', 'funding', 'visaType', 'university'] as const).map(
        (field) => {
          const options =
            field === 'citizenship' || field === 'residence'
              ? countryOptions(locale)
              : field === 'degree'
                ? (['bachelor', 'master', 'doctorate'] as const).map((x) => ({
                    value: x,
                    label: t[x],
                  }))
                : field === 'funding'
                  ? (['full', 'partial', 'self'] as const).map((x) => ({ value: x, label: t[x] }))
                  : undefined;
          return options ? (
            <Select
              key={field}
              label={t[field]}
              value={answers[field] ?? ''}
              options={[{ value: '', label: t.none }, ...options]}
              onChange={(x) => setAnswers({ ...answers, [field]: String(x) })}
            />
          ) : (
            <Field
              key={field}
              label={t[field]}
              value={answers[field] ?? ''}
              onChangeText={(x) => setAnswers({ ...answers, [field]: x })}
              maxLength={160}
            />
          );
        },
      )}
      <Action
        label={t.save}
        disabled={!data.active || save.isPending}
        onPress={() => save.mutate()}
      />
      <Notice error={save.error} success={save.isSuccess ? t.saved : undefined} />
    </Card>
  );
}
function ReviewUpdate({ data }: { data: Journey }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    client = useQueryClient(),
    q = useRemote<RevisionUpdate>(
      '/applications/' + data.applicationId + '/roadmap/update',
      data.active,
    ),
    adopt = useMutation({
      mutationFn: () => roadmapApi.adopt(data.applicationId, data.version, data.latestRevisionId!),
      onSuccess: async () => {
        await client.invalidateQueries({ queryKey: ['account'] });
        router.replace('/applications/' + data.applicationId + '/roadmap');
      },
    });
  return (
    <>
      <Card>
        <Text style={s.body}>{t.updateHelp}</Text>
        <Notice error={q.error ?? adopt.error} />
        {q.isPending && <Loading />}
        {q.data && (
          <>
            <Text style={s.title}>{q.data.document.title}</Text>
            <Text style={s.body}>{q.data.document.summary}</Text>
            {q.data.document.stages.map((stage) => (
              <View key={stage.id}>
                <Text style={s.label}>{stage.title}</Text>
                {stage.steps.map((step) => (
                  <View key={step.id}>
                    <Text style={s.body}>{step.title}</Text>
                    {q.data!.changes.added.includes(step.id) && <Badge label={t.addedStep} />}
                    {q.data!.changes.changed.includes(step.id) && <Badge label={t.updatedStep} />}
                    <Text style={s.body}>{step.instructions}</Text>
                  </View>
                ))}
              </View>
            ))}
            {q.data.changes.removed.map((step) => (
              <Text key={step.id} style={s.body}>
                {t.removedSteps}: {step.title}
              </Text>
            ))}
            <Action
              label={t.adopt}
              disabled={adopt.isPending || !data.latestRevisionId}
              onPress={() => adopt.mutate()}
            />
          </>
        )}
      </Card>
    </>
  );
}
