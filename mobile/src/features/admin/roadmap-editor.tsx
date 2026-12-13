import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import {
  Action,
  Card,
  Field,
  Hero,
  Loading,
  Notice,
  Screen,
  useStyles,
} from '../../components/ui/elements';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { RecordList } from '../../components/ui/record-list';
import { useAccount, useRemote, useSave } from '../../lib/query/remote';
import { useUpload } from '../account/use-upload';
import { useLocale } from '../../lib/query/provider';
import { roadmapMessages } from '../../i18n/roadmaps';
import { api } from '../../lib/api/client';
import { ProtectedMedia } from '../roadmaps/protected-media';
import type { Roadmap, SourceCheck, Media, RoadmapDocument } from '../roadmaps/types';
import { SchemaForm } from './schema-form';
import { RecordDetails } from './record-details';
import { schemaFor, type Data, type Schema } from './schema';
function pickSchema(schema: Schema, keys: string[]): Schema {
  return {
    ...schema,
    properties: Object.fromEntries(
      Object.entries(schema.properties ?? {}).filter(([k]) => keys.includes(k)),
    ),
    required: schema.required?.filter((k) => keys.includes(k)),
  };
}
export function RoadmapEditor({
  id,
  section = 'edit',
  parts = [],
}: {
  id?: string;
  section?: string;
  parts?: string[];
}) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    account = useAccount(),
    q = useRemote<Roadmap>('/admin/roadmaps/' + id, !!id),
    links = useRemote<{ id: string; label: string }[]>('/admin/roadmaps/' + id + '/links', !!id),
    base = '/admin/roadmaps/' + id;
  const schema = schemaFor(id ? 'PUT' : 'POST', id ? '/admin/roadmaps/:id' : '/admin/roadmaps');
  if (!id)
    return (
      <Screen>
        <Hero title={t.new} />
        <SchemaForm
          method="POST"
          path="/admin/roadmaps"
          initial={{ locale, sources: [], stages: [], cycleIds: [] }}
          schema={pickSchema(schema, [
            'title',
            'summary',
            'locale',
            'country',
            'university',
            'cycleIds',
          ])}
          onSuccess={(r) => router.replace('/admin/roadmaps/' + r.id)}
        />
      </Screen>
    );
  const d = q.data;
  if (!d)
    return (
      <Screen>
        <Notice error={q.error} />
        {q.isPending && <Loading />}
      </Screen>
    );
  const doc = d.draft,
    stage = doc.stages.find((x) => x.id === parts[0]);
  const prepare = (value: Data) => ({ ...doc, ...value, version: d.version });
  const saved = () => router.replace(base + '/' + section);
  if (section === 'stages' && !parts.length)
    return (
      <RecordList<Data>
        title={t.stages}
        path={base + '/stages/list'}
        search
        sorts={['position', 'title'].map((value) => ({
          value,
          label: value === 'title' ? t.titleLabel : t.stages,
        }))}
        idOf={(x) => String(x.id)}
        header={
          account.data?.editRoadmaps && (
            <Action
              label={t.stageNew}
              icon="add"
              onPress={() => router.push(base + '/stages/new')}
            />
          )
        }
        renderItem={(x) => (
          <Card>
            <Action
              label={String(x.title)}
              outline
              onPress={() => router.push(base + '/stages/' + x.id)}
            />
            {account.data?.editRoadmaps && <Reorder data={d} stageId={String(x.id)} />}
          </Card>
        )}
      />
    );
  if (section === 'sources' && !parts.length)
    return (
      <RecordList<Data>
        title={t.sources}
        path={base + '/sources/list'}
        search
        idOf={(x) => String(x.id)}
        header={
          <>
            {account.data?.editRoadmaps && (
              <Action label={t.sourceNew} onPress={() => router.push(base + '/sources/new')} />
            )}
            <SourceChecks id={id} />
          </>
        }
        renderItem={(x) => (
          <Action
            label={String(x.title)}
            outline
            onPress={() => router.push(base + '/sources/' + x.id)}
          />
        )}
      />
    );
  if (section === 'media')
    return parts.length ? (
      <MediaRecord id={id} mediaId={parts[0]} />
    ) : (
      <RecordList<Media>
        title={t.media}
        path={base + '/media/list'}
        search
        idOf={(x) => x.id}
        header={account.data?.roadmapMedia && <MediaUpload id={id} />}
        renderItem={(x) => (
          <Card>
            <Action label={x.title} outline onPress={() => router.push(base + '/media/' + x.id)} />
            <Text style={s.body}>{t[x.status as keyof typeof t] ?? x.status}</Text>
          </Card>
        )}
      />
    );
  if (section === 'history' || section === 'preview') {
    const revision = section === 'preview' ? d.publishedRevisionId : parts[0];
    return revision ? (
      <Revision id={id} revision={revision} />
    ) : section === 'preview' ? (
      <Screen>
        <Notice error={t.noPublished} />
      </Screen>
    ) : (
      <RecordList<Data>
        title={t.history}
        path={base + '/history'}
        search
        idOf={(x) => String(x.id)}
        renderItem={(x) => (
          <Action
            label={String(x.title ?? t.version)}
            outline
            onPress={() => router.push(base + '/history/' + x.id)}
          />
        )}
      />
    );
  }
  if (section === 'stages' && stage && parts[1] === 'steps' && !parts[2])
    return (
      <RecordList<Data>
        title={stage.title}
        path={base + '/stages/' + stage.id + '/steps/list'}
        search
        idOf={(x) => String(x.id)}
        header={
          account.data?.editRoadmaps && (
            <Action
              label={t.stepNew}
              onPress={() => router.push(base + '/stages/' + stage.id + '/steps/new')}
            />
          )
        }
        renderItem={(x) => (
          <Card>
            <Action
              label={String(x.title)}
              outline
              onPress={() => router.push(base + '/stages/' + stage.id + '/steps/' + x.id)}
            />
            {account.data?.editRoadmaps && (
              <Reorder data={d} stageId={stage.id} stepId={String(x.id)} />
            )}
          </Card>
        )}
      />
    );
  if (!account.data?.editRoadmaps)
    return (
      <Screen>
        <Notice error={t.loadError} />
      </Screen>
    );
  if (section === 'sources' && parts[0]) {
    const source = doc.sources.find((x) => x.id === parts[0]),
      sourceSchema = schema.properties!.sources.items!;
    return (
      <Screen>
        <Hero title={t.sources} />
        <SchemaForm
          key={d.version}
          method="PUT"
          path={base}
          contractPath="/admin/roadmaps/:id"
          schema={sourceSchema}
          initial={source ?? { id: randomUUID(), title: '', url: '', verifiedOn: null }}
          prepare={(value) =>
            prepare({
              sources: source
                ? doc.sources.map((x) => (x.id === source.id ? value : x))
                : [...doc.sources, value],
            })
          }
          onSuccess={saved}
        />
        {source && (
          <RemovePart
            data={d}
            value={{ sources: doc.sources.filter((x) => x.id !== source.id) }}
            onSuccess={saved}
          />
        )}
      </Screen>
    );
  }
  if (section === 'stages' && parts[0]) {
    const itemSchema = schema.properties!.stages.items!;
    if (stage && parts[1] === 'steps' && parts[2]) {
      const step = stage.steps.find((x) => x.id === parts[2]),
        stepSchema = itemSchema.properties!.steps.items!;
      const allSteps = doc.stages.flatMap((x) => x.steps).filter((x) => x.id !== step?.id);
      return (
        <Screen>
          <Hero title={step?.title ?? t.stepNew} />
          <SchemaForm
            key={d.version}
            method="PUT"
            path={base}
            contractPath="/admin/roadmaps/:id"
            schema={stepSchema}
            initial={
              (step as unknown as Data) ?? {
                id: randomUUID(),
                title: '',
                instructions: '',
                field: '',
                example: '',
                required: true,
                reviewed: false,
                conditions: [],
                dependsOn: [],
                sourceIds: [],
                media: [],
                fee: null,
                deadline: null,
                officialUrl: null,
              }
            }
            recordPaths={{ mediaId: base + '/media/list?status=ready' }}
            localOptions={{
              dependsOn: allSteps.map((x) => ({ value: x.id, label: x.title })),
              sourceIds: doc.sources.map((x) => ({ value: x.id, label: x.title })),
            }}
            prepare={(value) =>
              prepare({
                stages: doc.stages.map((x) =>
                  x.id === stage.id
                    ? {
                        ...x,
                        steps: step
                          ? x.steps.map((v) => (v.id === step.id ? value : v))
                          : [...x.steps, value],
                      }
                    : x,
                ),
              })
            }
            onSuccess={() => router.replace(base + '/stages/' + stage.id + '/steps')}
          />
          {step && (
            <RemovePart
              data={d}
              value={{
                stages: doc.stages.map((x) =>
                  x.id === stage.id ? { ...x, steps: x.steps.filter((v) => v.id !== step.id) } : x,
                ),
              }}
              onSuccess={() => router.replace(base + '/stages/' + stage.id + '/steps')}
            />
          )}
        </Screen>
      );
    }
    return (
      <Screen>
        <Hero title={stage?.title ?? t.stageNew} />
        <SchemaForm
          key={d.version}
          method="PUT"
          path={base}
          contractPath="/admin/roadmaps/:id"
          schema={pickSchema(itemSchema, ['id', 'title', 'description', 'conditions'])}
          initial={
            (stage as unknown as Data) ?? {
              id: randomUUID(),
              title: '',
              description: '',
              conditions: [],
            }
          }
          prepare={(value) =>
            prepare({
              stages: stage
                ? doc.stages.map((x) => (x.id === stage.id ? { ...x, ...value } : x))
                : [...doc.stages, { ...value, steps: [] }],
            })
          }
          onSuccess={saved}
        />
        {stage && (
          <>
            <Action
              label={t.steps}
              outline
              onPress={() => router.push(base + '/stages/' + stage.id + '/steps')}
            />
            <RemovePart
              data={d}
              value={{ stages: doc.stages.filter((x) => x.id !== stage.id) }}
              onSuccess={saved}
            />
          </>
        )}
      </Screen>
    );
  }
  return (
    <Screen>
      <Hero title={d.title} />
      <SchemaForm
        key={d.version}
        method="PUT"
        path={base}
        contractPath="/admin/roadmaps/:id"
        schema={pickSchema(schema, [
          'title',
          'summary',
          'locale',
          'country',
          'university',
          'cycleIds',
        ])}
        initial={doc as unknown as Data}
        recordLabels={Object.fromEntries(links.data?.map((x) => [x.id, x.label]) ?? [])}
        prepare={prepare}
      />
      {['stages', 'sources', 'media', 'history', 'preview'].map((x) => (
        <Action
          key={x}
          label={t[x as keyof typeof t]}
          outline
          onPress={() => router.push(base + '/' + x)}
        />
      ))}
    </Screen>
  );
}
function RemovePart({
  data,
  value,
  onSuccess,
}: {
  data: Roadmap;
  value: Data;
  onSuccess: () => void;
}) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    save = useSave('/admin/roadmaps/' + data.id, 'PUT');
  return (
    <>
      <ConfirmAction
        label={t.remove}
        destructive
        disabled={save.isPending}
        onConfirm={() =>
          save.mutate({ ...data.draft, ...value, version: data.version }, { onSuccess })
        }
      />
      <Notice error={save.error} />
    </>
  );
}
function SourceChecks({ id }: { id: string }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    account = useAccount(),
    q = useRemote<SourceCheck[]>('/admin/roadmaps/' + id + '/sources');
  return (
    <>
      <Notice error={q.error} />
      {q.data
        ?.filter((x) => x.changed || x.error)
        .map((x) => (
          <Card key={x.sourceId}>
            <Text style={s.body}>{x.error ?? t.changed}</Text>
            {x.changed && x.digest && account.data?.publishRoadmaps && (
              <Acknowledge id={id} source={x} />
            )}
          </Card>
        ))}
    </>
  );
}
function Acknowledge({ id, source }: { id: string; source: SourceCheck }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    save = useSave('/admin/roadmaps/' + id + '/sources/' + source.sourceId + '/acknowledge');
  return (
    <>
      <ConfirmAction
        label={t.acknowledge}
        disabled={save.isPending}
        onConfirm={() => save.mutate({ digest: source.digest })}
      />
      <Notice error={save.error} />
    </>
  );
}
function MediaUpload({ id }: { id: string }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    upload = useUpload(),
    client = useQueryClient(),
    [title, setTitle] = useState(''),
    [transcript, setTranscript] = useState('');
  return (
    <Card>
      <Text style={s.body}>{t.uploadHelp}</Text>
      <Field label={t.alt} value={title} onChangeText={setTitle} maxLength={180} />
      <Field
        label={t.transcript}
        value={transcript}
        onChangeText={setTranscript}
        multiline
        maxLength={20000}
      />
      <Action
        label={upload.busy ? t.processing : t.upload}
        disabled={upload.busy || title.trim().length < 2}
        onPress={() =>
          void upload
            .upload('/admin/roadmaps/' + id + '/media', { title, transcript }, true)
            .then(() => client.invalidateQueries({ queryKey: ['account'] }))
            .catch(() => {})
        }
      />
      <Notice error={upload.error} />
    </Card>
  );
}
function MediaRecord({ id, mediaId }: { id: string; mediaId: string }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    account = useAccount(),
    q = useRemote<Media>('/admin/roadmaps/' + id + '/media/' + mediaId),
    remove = useSave('/admin/roadmaps/' + id + '/media/' + mediaId, 'DELETE');
  if (!q.data)
    return (
      <Screen>
        <Loading />
        <Notice error={q.error} />
      </Screen>
    );
  const m = q.data;
  return (
    <Screen>
      <Hero title={m.title} />
      <RecordDetails data={m} />
      {account.data?.roadmapMedia && (
        <>
          <SchemaForm
            method="PUT"
            path={'/admin/roadmaps/' + id + '/media/' + mediaId}
            contractPath="/admin/roadmaps/:id/media/:mediaId"
            initial={m as unknown as Data}
          />
          <ConfirmAction
            label={t.delete}
            destructive
            onConfirm={() =>
              remove.mutate(undefined, {
                onSuccess: () => router.replace('/admin/roadmaps/' + id + '/media'),
              })
            }
          />
          <Notice error={remove.error} />
        </>
      )}
      <ProtectedMedia
        attachment={{ mediaId, alt: m.title, caption: '', annotations: [] }}
        path={'/admin/roadmaps/media/' + mediaId + '/playback'}
      />
    </Screen>
  );
}
function Revision({ id, revision }: { id: string; revision: string }) {
  const q = useRemote<{ document: RoadmapDocument }>(
    '/admin/roadmaps/' + id + '/history/' + revision,
  );
  return (
    <Screen>
      <Notice error={q.error} />
      {q.data ? <RecordDetails data={q.data.document} /> : <Loading />}
    </Screen>
  );
}

function Reorder({ data, stageId, stepId }: { data: Roadmap; stageId: string; stepId?: string }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    save = useSave('/admin/roadmaps/' + data.id, 'PUT'),
    stage = data.draft.stages.find((x) => x.id === stageId)!;
  const values = stepId ? stage.steps : data.draft.stages,
    index = values.findIndex((x) => x.id === (stepId ?? stageId));
  function shift(delta: number) {
    const reordered = [...values];
    [reordered[index], reordered[index + delta]] = [reordered[index + delta], reordered[index]];
    save.mutate({
      ...data.draft,
      version: data.version,
      stages: stepId
        ? data.draft.stages.map((x) => (x.id === stageId ? { ...x, steps: reordered } : x))
        : reordered,
    });
  }
  return (
    <View style={s.row}>
      <Action
        label={t.moveUp}
        outline
        disabled={index <= 0 || save.isPending}
        onPress={() => shift(-1)}
      />
      <Action
        label={t.moveDown}
        outline
        disabled={index >= values.length - 1 || save.isPending}
        onPress={() => shift(1)}
      />
      <Notice error={save.error} />
    </View>
  );
}
