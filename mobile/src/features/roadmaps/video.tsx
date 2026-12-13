import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { Notice } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { roadmapMessages } from '../../i18n/roadmaps';
export default function Video({ url }: { url: string }) {
  const { locale } = useLocale(),
    [failed, setFailed] = useState(false),
    player = useVideoPlayer(null, (p) => {
      p.loop = false;
      p.muted = false;
    });
  useEffect(() => {
    let current = true;
    const position = player.currentTime,
      playing = player.playing;
    setFailed(false);
    void player
      .replaceAsync({ uri: url, useCaching: false })
      .then(() => {
        if (!current) return;
        player.currentTime = position;
        if (playing) player.play();
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [player, url]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') player.pause();
    });
    return () => sub.remove();
  }, [player]);
  return (
    <>
      <VideoView
        player={player}
        nativeControls
        fullscreenOptions={{ enable: true }}
        style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 12 }}
      />
      {failed && <Notice error={roadmapMessages[locale].loadError} />}
    </>
  );
}
