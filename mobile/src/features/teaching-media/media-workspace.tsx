import { youtubeVideoId } from './youtube';
import { YoutubeVideo } from './youtube-video';
import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { RecordList } from '../../components/ui/record-list';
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
import { Select } from '../../components/ui/select';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { useLocale } from '../../lib/query/provider';
import { useRemote, useSave } from '../../lib/query/remote';
import { useUpload } from '../account/use-upload';
import { ProtectedMedia } from '../roadmaps/protected-media';
import { mediaMessages } from '../../i18n/media';
import { common } from '../../i18n/common';
type Asset = {
  id: string;
  title: string;
  transcript: string;
  url: string | null;
  sourceKind: 'upload' | 'youtube';
  status: string;
  error: string | null;
};
export function MediaWorkspace({
  endpoint,
  base,
  selected,
  canEdit,
}: {
  endpoint: string;
  base: string;
  selected?: string;
  canEdit: boolean;
}) {
  const { locale } = useLocale(),
    t = mediaMessages[locale],
    s = useStyles(),
    q = useRemote<Asset>(endpoint + '/' + selected, !!selected && selected !== 'new');
  if (!selected)
    return (
      <RecordList<Asset>
        title={t.media}
        path={endpoint + '/list'}
        search
        sorts={[
          { value: 'title', label: t.title },
          { value: 'sourceKind', label: t.sourceKind },
        ]}
        idOf={(m) => m.id}
        header={
          canEdit && (
            <Action
              label={common[locale].add}
              icon="add"
              onPress={() => router.push(base + '/new')}
            />
          )
        }
        renderItem={(m) => (
          <Card>
            <Action label={m.title} outline onPress={() => router.push(base + '/' + m.id)} />
            <Text style={s.body}>{m.sourceKind === 'youtube' ? t.youtube : t.upload}</Text>
          </Card>
        )}
      />
    );
  if (selected === 'new')
    return (
      <Screen>
        <Hero title={t.media} />
        <MediaForm endpoint={endpoint} base={base} canEdit={canEdit} />
      </Screen>
    );
  return (
    <Screen>
      <Hero title={q.data?.title ?? t.media} />
      {q.data ? (
        <>
          <MediaForm
            key={q.data.id}
            endpoint={endpoint}
            base={base}
            canEdit={canEdit}
            item={q.data}
          />
          {q.data.status === 'ready' && (
            <ProtectedMedia
              attachment={{ mediaId: q.data.id, alt: q.data.title, caption: '', annotations: [] }}
              path={endpoint + '/' + selected + '/playback'}
            />
          )}
        </>
      ) : (
        <Loading />
      )}
      <Notice error={q.error} />
    </Screen>
  );
}
function MediaForm({
  endpoint,
  base,
  canEdit,
  item,
}: {
  endpoint: string;
  base: string;
  canEdit: boolean;
  item?: Asset;
}) {
  const { locale } = useLocale(),
    t = mediaMessages[locale],
    s = useStyles(),
    client = useQueryClient(),
    upload = useUpload(),
    [source, setSource] = useState(item?.sourceKind ?? 'upload'),
    [title, setTitle] = useState(item?.title ?? ''),
    [url, setUrl] = useState(item?.url ?? ''),
    [transcript, setTranscript] = useState(item?.transcript ?? '');
  const save = useSave<Record<string, unknown>>(
      endpoint + (item ? '/' + item.id : '/youtube'),
      item ? 'PUT' : 'POST',
    ),
    remove = useSave(endpoint + '/' + item?.id, 'DELETE'),
    retry = useSave(endpoint + '/' + item?.id + '/finalize');
  const busy = save.isPending || upload.busy || remove.isPending;
  return (
    <Card>
      {!item && (
        <Select
          label={t.source}
          value={source}
          options={[
            { value: 'upload', label: t.upload },
            { value: 'youtube', label: t.youtube },
          ]}
          onChange={(value) => setSource(value as typeof source)}
        />
      )}
      <Field
        label={t.title}
        value={title}
        onChangeText={setTitle}
        maxLength={180}
        editable={canEdit && !busy}
      />
      {source === 'youtube' && (
        <Field
          label={t.link}
          value={url}
          onChangeText={setUrl}
          maxLength={1000}
          keyboardType="url"
          autoCapitalize="none"
          editable={canEdit && !busy}
        />
      )}
      {!item && source === 'youtube' && youtubeVideoId(url) && (
        <YoutubeVideo id={youtubeVideoId(url)!} title={title || t.preview} />
      )}
      <Field
        label={t.transcript}
        value={transcript}
        onChangeText={setTranscript}
        maxLength={20000}
        multiline
        editable={canEdit && !busy}
      />
      {canEdit && (
        <Action
          label={
            busy
              ? t.uploading
              : item
                ? common[locale].save
                : source === 'youtube'
                  ? t.add
                  : t.upload
          }
          disabled={busy || title.trim().length < 2 || (source === 'youtube' && !url)}
          onPress={() => {
            if (item || source === 'youtube')
              save.mutate(
                { title, transcript, ...(source === 'youtube' ? { url } : {}) },
                { onSuccess: () => router.replace(base) },
              );
            else
              void upload
                .upload(endpoint, { title, transcript }, true)
                .then(() => {
                  void client.invalidateQueries({ queryKey: ['account'] });
                  router.replace(base);
                })
                .catch(() => {});
          }}
        />
      )}
      {item && canEdit && (
        <ConfirmAction
          label={t.remove}
          destructive
          disabled={busy}
          onConfirm={() => remove.mutate(undefined, { onSuccess: () => router.replace(base) })}
        />
      )}
      {item && ['pending', 'scanning'].includes(item.status) && canEdit && (
        <Action
          label={common[locale].retry}
          disabled={retry.isPending}
          outline
          onPress={() => retry.mutate({})}
        />
      )}
      <Notice
        error={save.error ?? remove.error ?? retry.error ?? upload.error ?? item?.error}
        success={save.isSuccess ? t.saved : undefined}
      />
      <Text style={s.body}>{t.privacy}</Text>
    </Card>
  );
}
