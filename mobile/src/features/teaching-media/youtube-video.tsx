import { useState,useEffect,useCallback } from 'react';
import { View,AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import WebView from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Action, Notice } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { SITE_URL } from '../../lib/api/auth';
import { mediaMessages } from '../../i18n/media';
export function YoutubeVideo({ id, title }: { id: string; title: string }) {
  const { locale } = useLocale(),
    t = mediaMessages[locale],
    [playing, setPlaying] = useState(false),
    [failed, setFailed] = useState(false);
  useFocusEffect(useCallback(()=>()=>setPlaying(false),[]));
  useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state!=='active')setPlaying(false);});return()=>listener.remove();},[]);
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  const src =
    'https://www.youtube-nocookie.com/embed/' +
    id +
    '?playsinline=1&rel=0&origin=' +
    encodeURIComponent(new URL(SITE_URL).origin);
  return (
    <View style={{ gap: 12 }}>
      {playing ? (
        <View style={{width:'100%',aspectRatio:16/9,borderRadius:12,overflow:'hidden'}}><WebView
          accessibilityLabel={title}
          style={{flex:1,backgroundColor:'transparent'}}
          scrollEnabled={false}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction
          originWhitelist={['https://*']}
          source={{
            html:
              '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"></head><body style="margin:0;background:transparent"><iframe style="position:absolute;width:100%;height:100%;border:0" src="' +
              src.replace(/&/g, '&amp;') +
              '" allow="encrypted-media;fullscreen;picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>',
            baseUrl: SITE_URL,
          }}
          setSupportMultipleWindows={false}
          onError={() => setFailed(true)}
          onHttpError={() => setFailed(true)}
          onShouldStartLoadWithRequest={(request) => {
            if (request.url === 'about:blank' || request.url === SITE_URL || request.url.startsWith(SITE_URL + '/'))
              return true;
            try {
              const u = new URL(request.url);
              return (
                (request.isTopFrame === false || u.pathname.startsWith('/embed/')) &&
                u.protocol === 'https:' &&
                ['www.youtube-nocookie.com', 'www.youtube.com'].includes(u.hostname)
              );
            } catch {
              return false;
            }
          }}
        /></View>
      ) : (
        <Action label={t.play} icon="play-circle-outline" onPress={() => setPlaying(true)} />
      )}
      <Notice error={failed ? t.unavailable : undefined} />
      <Action
        label={t.open}
        outline
        icon="open-outline"
        onPress={() => void WebBrowser.openBrowserAsync('https://www.youtube.com/watch?v=' + id)}
      />
    </View>
  );
}
