import { statusText } from '../../i18n/status';
import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { RecordList } from '../../components/ui/record-list';
import { Select } from '../../components/ui/select';
import { common } from '../../i18n/common';
import { workspaceMessages } from '../../i18n/workspace';
import { useLocale } from '../../lib/query/provider';
import { useAccount, useRemote, useSave } from '../../lib/query/remote';
import { useUpload } from '../account/use-upload';
import { api } from '../../lib/api/client';
import { openHelpfulLink } from '../../lib/api/navigation';
import type { Review } from '../../lib/api/types';
export function ReviewList() {
  const { locale, t } = useLocale(),
    m = common[locale],
    s = useStyles(),
    account = useAccount();
  return (
    <RecordList<Review>
      title={t.reviews}
      path="/review-requests"
      enabled={!!account.user}
      idOf={(x) => x.id}
      header={
        <Action
          label={account.user ? m.add : m.signIn}
          onPress={() => router.push(account.user ? '/reviews/new' : '/sign-in')}
        />
      }
      renderItem={(x) => (
        <Card>
          <Action
            label={workspaceMessages[locale][x.kind as 'document' | 'essay']}
            outline
            onPress={() => router.push('/reviews/' + x.id)}
          />
          <Text style={s.body}>{statusText(locale, x.status)}</Text>
        </Card>
      )}
    />
  );
}
export function NewReview() {
  const { locale, t } = useLocale(),
    m = common[locale],
    w = workspaceMessages[locale],
    s = useStyles(),
    account = useAccount(),
    upload = useUpload(),
    save = useSave('/review-requests'),
    [kind, setKind] = useState('document'),
    [notes, setNotes] = useState(''),
    [fileId, setFileId] = useState<string>();
  return (
    <Screen>
      <Hero title={t.reviews} />
      {!account.user ? (
        <Action label={t.signIn} onPress={() => router.push('/sign-in')} />
      ) : (
        <Card>
          <Select
            label={t.reviews}
            value={kind}
            options={[
              { value: 'document', label: w.document },
              { value: 'essay', label: w.essay },
            ]}
            onChange={(x) => setKind(String(x))}
          />
          <Field
            label={w.whatShouldTheReviewerCheck}
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={1500}
          />
          <Action
            label={upload.busy ? m.uploading : m.upload}
            disabled={upload.busy}
            outline
            onPress={() =>
              void upload
                .upload('/uploads', { purpose: 'premium_review' })
                .then((id) => setFileId(id))
                .catch(() => {})
            }
          />
          {fileId && <Text style={s.accent}>{m.saved}</Text>}
          <Action
            label={m.submit}
            disabled={!fileId || upload.busy || save.isPending}
            onPress={() =>
              save.mutate(
                { kind, notes, fileId },
                {
                  onSuccess: (result) => {
                    if (result && typeof result === 'object' && 'id' in result)
                      router.replace('/reviews/' + String(result.id));
                    else router.replace('/reviews');
                  },
                },
              )
            }
          />
          <Notice error={upload.error || save.error} />
        </Card>
      )}
    </Screen>
  );
}
export function ReviewDetail({ id }: { id: string }) {
  const { locale, t } = useLocale(),
    m = common[locale],
    s = useStyles(),
    q = useRemote<Review & { notes: string; createdAt: string }>('/review-requests/' + id),
    download = useMutation({
      mutationFn: async () => {
        const file = await api<{ url: string }>('/review-requests/' + id + '/file');
        await openHelpfulLink(file.url);
      },
    });
  return (
    <Screen>
      <Notice error={q.error ?? download.error} />
      {q.isPending && <Loading />}
      {q.data && (
        <>
          <Hero title={t.reviews} />
          <Card>
            <Text style={s.label}>
              {workspaceMessages[locale][q.data.kind as 'document' | 'essay']}
            </Text>
            <Text style={s.body}>{statusText(locale, q.data.status)}</Text>
            <Text style={s.body}>{q.data.notes}</Text>
            {q.data.feedback && (
              <Text selectable style={s.body}>
                {q.data.feedback}
              </Text>
            )}
            <Action
              label={m.open}
              outline
              disabled={download.isPending}
              onPress={() => download.mutate()}
            />
          </Card>
        </>
      )}
    </Screen>
  );
}
