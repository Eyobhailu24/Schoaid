'use client';
import { youtubeVideoId } from '../youtube';
import { YoutubeVideo } from '@/components/ui/youtube-video';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FormSelect, FormSelectOption } from '@/components/ui/form-select';
import { ResourceList } from '@/features/admin/components/resource-list';
import { ConfirmAction } from '@/features/admin/components/confirm-action';
import { MediaView } from '@/features/roadmaps/components/media-view';
import { api } from '@/lib/api/client';
import { mediaMessages } from '@/i18n/media';
import type { Locale } from '@/i18n/messages';
type Asset = {
  id: string;
  title: string;
  transcript: string;
  sourceKind: 'youtube' | 'upload';
  url: string | null;
  status: string;
  mime: string;
  error: string | null;
};
export function MediaWorkspace({
  locale,
  user,
  canEdit,
  endpoint,
  base,
  selected,
}: {
  locale: Locale;
  user: string;
  canEdit: boolean;
  endpoint: string;
  base: string;
  selected?: string;
}) {
  const t = mediaMessages[locale],
    router = useRouter(),
    client = useQueryClient(),
    [source, setSource] = useState('upload'),
    [previewUrl, setPreviewUrl] = useState('');
  const detail = useQuery({
    queryKey: ['account', user, 'teaching-media', endpoint, selected],
    enabled: !!selected && selected !== 'new',
    queryFn: ({ signal }) => api<Asset>(endpoint + '/' + selected, { signal }),
    refetchInterval: (q) =>
      ['pending', 'scanning'].includes(q.state.data?.status ?? '') ? 5000 : false,
  });
  const write = useMutation({
    mutationFn: async ({
      action,
      form,
    }: {
      action: 'save' | 'delete' | 'retry';
      form?: FormData;
    }) => {
      if (action === 'delete') return api(endpoint + '/' + selected, { method: 'DELETE' });
      if (action === 'retry')
        return api(endpoint + '/' + selected + '/finalize', { method: 'POST', body: '{}' });
      const title = String(form?.get('title') ?? '').trim(),
        transcript = String(form?.get('transcript') ?? '');
      if (selected !== 'new')
        return api(endpoint + '/' + selected, {
          method: 'PUT',
          body: JSON.stringify({
            title,
            transcript,
            ...(detail.data?.sourceKind === 'youtube' ? { url: String(form?.get('url')) } : {}),
          }),
        });
      if (source === 'youtube')
        return api<{ id: string }>(endpoint + '/youtube', {
          method: 'POST',
          body: JSON.stringify({ title, transcript, url: String(form?.get('url')) }),
        });
      const file = form?.get('file');
      if (!(file instanceof File) || !file.size) throw new Error(t.upload);
      const upload = await api<{ id: string; url: string; headers: Record<string, string> }>(
        endpoint,
        {
          method: 'POST',
          body: JSON.stringify({ title, transcript, mime: file.type, size: file.size }),
        },
      );
      const response = await fetch(upload.url, {
        method: 'PUT',
        headers: upload.headers,
        body: file,
      });
      if (!response.ok) throw new Error(t.upload);
      await api(endpoint + '/' + upload.id + '/finalize', { method: 'POST', body: '{}' });
      return upload;
    },
    onSuccess: async (result, _input) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['account', user] }),
        client.invalidateQueries({ queryKey: ['admin-list', user] }),
      ]);
      router.refresh();
      if (_input.action === 'delete') router.replace(base);
      else if (selected === 'new' && result && typeof result === 'object' && 'id' in result)
        router.replace(base + '/' + String(result.id));
    },
  });
  if (!selected)
    return (
      <ResourceList
        locale={locale}
        title={t.media}
        endpoint={endpoint + '/list'}
        basePath={base}
        create={canEdit}
        columns={[
          { key: 'title', label: t.title },
          { key: 'sourceKind', label: t.sourceKind },
          { key: 'status', label: t.status },
        ]}
        valueLabels={{ upload: t.upload, youtube: t.youtube }}
      />
    );
  const item = detail.data;
  return (
    <Card className="grid gap-5 p-5">
      <Button asChild variant="ghost" className="w-fit">
        <Link href={base}>{t.media}</Link>
      </Button>
      <h1 className="text-2xl font-semibold">{item?.title ?? t.media}</h1>
      {selected === 'new' || item ? (
        <>
          <form
            key={item?.id ?? 'new'}
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              write.mutate({ action: 'save', form: new FormData(event.currentTarget) });
            }}
          >
            <fieldset disabled={!canEdit || write.isPending} className="grid gap-4">
              {selected === 'new' && (
                <Label className="grid gap-2">
                  {t.source}
                  <FormSelect value={source} onValueChange={setSource}>
                    <FormSelectOption value="upload">{t.upload}</FormSelectOption>
                    <FormSelectOption value="youtube">{t.youtube}</FormSelectOption>
                  </FormSelect>
                </Label>
              )}
              <Label className="grid gap-2">
                {t.title}
                <Input
                  name="title"
                  required
                  minLength={2}
                  maxLength={180}
                  defaultValue={item?.title}
                />
              </Label>
              {(selected === 'new' ? source === 'youtube' : item?.sourceKind === 'youtube') ? (
                <Label className="grid gap-2">
                  {t.link}
                  <Input
                    name="url"
                    type="url"
                    required
                    maxLength={1000}
                    defaultValue={item?.url ?? ''}
                    onChange={(event) => setPreviewUrl(event.target.value)}
                    placeholder="https://www.youtube.com/watch?v=…"
                  />
                </Label>
              ) : (
                selected === 'new' && (
                  <Label className="grid gap-2">
                    {t.upload}
                    <Input
                      name="file"
                      type="file"
                      required
                      accept="image/png,image/jpeg,application/pdf,video/mp4,video/webm"
                    />
                  </Label>
                )
              )}
              <Label className="grid gap-2">
                {t.transcript}
                <Textarea name="transcript" maxLength={20000} defaultValue={item?.transcript} />
              </Label>
              {canEdit && (
                <Button className="w-fit" disabled={write.isPending}>
                  {write.isPending ? t.uploading : selected === 'new' ? t.attach : t.edit}
                </Button>
              )}
            </fieldset>
          </form>
          {selected === 'new' && source === 'youtube' && youtubeVideoId(previewUrl) && (
            <YoutubeVideo id={youtubeVideoId(previewUrl)!} title={t.preview} locale={locale} />
          )}
          {item?.status === 'ready' && (
            <MediaView
              locale={locale}
              user={user}
              attachment={{ mediaId: item.id, alt: item.title, caption: '', annotations: [] }}
              path={endpoint + '/' + item.id + '/playback'}
            />
          )}
          {item && ['pending', 'scanning'].includes(item.status) && canEdit && (
            <Button
              variant="outline"
              disabled={write.isPending}
              onClick={() => write.mutate({ action: 'retry' })}
            >
              {t.uploading}
            </Button>
          )}
          {item && canEdit && (
            <ConfirmAction
              locale={locale}
              label={t.remove}
              disabled={write.isPending}
              onConfirm={() => write.mutate({ action: 'delete' })}
            />
          )}
          {item?.error && (
            <p role="alert" className="text-sm text-destructive">
              {item.error}
            </p>
          )}
        </>
      ) : (
        <p role="status">{t.uploading}</p>
      )}
      {write.error || detail.error ? (
        <p role="alert" className="text-sm text-destructive">
          {(write.error ?? detail.error)?.message}
        </p>
      ) : (
        write.isSuccess && (
          <p role="status" className="text-sm text-primary">
            {t.saved}
          </p>
        )
      )}
      <p className="text-sm text-muted-foreground">{t.privacy}</p>
    </Card>
  );
}
