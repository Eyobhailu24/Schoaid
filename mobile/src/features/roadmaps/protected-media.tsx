import { YoutubeVideo } from '../teaching-media/youtube-video';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Action, Card, Loading, Notice, useStyles } from '../../components/ui/elements';
import { api } from '../../lib/api/client';
import { auth } from '../../lib/api/auth';
import { useLocale } from '../../lib/query/provider';
import { roadmapMessages } from '../../i18n/roadmaps';
import { openHelpfulLink } from '../../lib/api/navigation';
import { useColors } from '../../theme/provider';
import type { Attachment } from './types';
const Video = lazy(() => import('./video'));
export function ProtectedMedia({ attachment, path }: { attachment: Attachment; path: string }) {
  const { locale } = useLocale(),
    t = roadmapMessages[locale],
    s = useStyles(),
    c = useColors(),
    user = auth.useSession().data?.user.id;
  const [load, setLoad] = useState(false),
    [ratio, setRatio] = useState(1.5);
  const q = useQuery({
    queryKey: ['account', user, 'playback', path],
    enabled: load,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) =>
      api<{ url: string; mime: string; transcript: string; expiresIn: number;sourceKind:'upload'|'youtube';youtubeId:string|null }>(path, { signal }),
  });
  useFocusEffect(useCallback(() => () => setLoad(false), []));
  useEffect(() => {
    if (!load) return;
    const sub = AppState.addEventListener('change', (x) => {
      if (x !== 'active') setLoad(false);
    });
    const timer = setTimeout(() => {
      if (q.data?.sourceKind!=='youtube'&&q.data?.mime.startsWith('video/')) void q.refetch();
    }, 240000);
    return () => {
      sub.remove();
      clearTimeout(timer);
    };
  }, [load, q.dataUpdatedAt]);
  return (
    <Card>
      <Text style={s.label}>{attachment.alt}</Text>
      {!load ? (
        <Action label={t.viewImage + ' / ' + t.watch} outline onPress={() => setLoad(true)} />
      ) : q.isPending ? (
        <Loading />
      ) : q.data ? (
        <>
          {q.data.sourceKind==='youtube'&&q.data.youtubeId?<YoutubeVideo id={q.data.youtubeId} title={attachment.alt}/>:q.data.mime.startsWith('image/') ? (
            <View style={{ width: '100%', aspectRatio: ratio }}>
              <Image
                accessibilityLabel={attachment.alt}
                source={{ uri: q.data.url }}
                contentFit="contain"
                cachePolicy="none"
                style={{ width: '100%', height: '100%', borderRadius: 12 }}
                onLoad={(e) => setRatio(e.source.width / e.source.height)}
              />
              {attachment.annotations.map((box, i) => (
                <View
                  key={i}
                  accessible
                  accessibilityLabel={box.label}
                  style={{
                    position: 'absolute',
                    left: `${box.x}%`,
                    top: `${box.y}%`,
                    width: `${box.width}%`,
                    height: `${box.height}%`,
                    borderWidth: 2,
                    borderColor: c.brand,
                    backgroundColor: 'transparent',
                  }}
                >
                  <Text
                    style={{
                      color: c.onBrand,
                      backgroundColor: c.brand,
                      fontSize: 12,
                      padding: 3,
                      alignSelf: 'flex-start',
                    }}
                  >
                    {i + 1}
                  </Text>
                </View>
              ))}
            </View>
          ) : q.data.mime.startsWith('video/') ? (
            <Suspense fallback={<Loading />}>
              <Video url={q.data.url} />
            </Suspense>
          ) : (
            <Action label={t.viewFile} onPress={() => void openHelpfulLink(q.data!.url)} />
          )}
          {q.data.transcript && (
            <Text selectable style={s.body}>
              {q.data.transcript}
            </Text>
          )}
          <Action
            label={t.reloadMedia}
            outline
            disabled={q.isFetching}
            onPress={() => void q.refetch()}
          />
          <Action label={t.close} outline onPress={() => setLoad(false)} />
        </>
      ) : (
        <>
          <Notice error={q.error} />
          <Action label={t.reloadMedia} outline onPress={() => void q.refetch()} />
        </>
      )}
      {attachment.annotations.map((box, i) => (
        <Text key={i} style={s.body}>
          {i + 1}. {box.label}
        </Text>
      ))}
      {attachment.caption && <Text style={s.body}>{attachment.caption}</Text>}
    </Card>
  );
}
