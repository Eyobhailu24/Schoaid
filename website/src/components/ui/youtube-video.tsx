'use client';
import { useState } from 'react';
import { Play, ExternalLink } from 'lucide-react';
import { Button } from './button';
import { mediaMessages } from '@/i18n/media';
import type { Locale } from '@/i18n/messages';
export function YoutubeVideo({ id, title, locale }: { id: string; title: string; locale: Locale }) {
  const [playing, setPlaying] = useState(false),
    [failed, setFailed] = useState(false),
    t = mediaMessages[locale];
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  return (
    <div className="grid gap-3">
      {playing ? (
        <iframe
          title={title}
          className="aspect-video w-full rounded-xl border-0 bg-secondary"
          loading="lazy"
          src={
            'https://www.youtube-nocookie.com/embed/' +
            id +
            '?playsinline=1&rel=0&origin=' +
            encodeURIComponent(window.location.origin)
          }
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="grid aspect-video place-items-center rounded-xl bg-secondary">
          <Button type="button" onClick={() => setPlaying(true)}>
            <Play className="size-4" />
            {t.play}
          </Button>
        </div>
      )}
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t.unavailable}
        </p>
      )}
      <Button asChild variant="ghost" className="w-fit text-sm">
        <a href={'https://www.youtube.com/watch?v=' + id} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="size-4" />
          {t.open}
        </a>
      </Button>
    </div>
  );
}
