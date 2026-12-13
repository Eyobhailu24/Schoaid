'use client';
import { YoutubeVideo } from '@/components/ui/youtube-video';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TeachingImage, TeachingVideo } from '@/components/ui/teaching-media';
import { roadmapMessages } from '@/i18n/roadmaps';
import type { Locale } from '@/i18n/messages';
import { usePlayback } from '../hooks/use-roadmaps';
import type { Attachment } from '../types';
export function MediaView({
  locale,
  user,
  attachment,
  application,
  revision,
  path,
}: {
  locale: Locale;
  user: string;
  attachment: Attachment;
  application?: string;
  revision?: string;
  path?:string;
}) {
  const [open, setOpen] = useState(false),
    [expired, setExpired] = useState(false),
    t = roadmapMessages[locale];
  const playback = usePlayback(
      open ? attachment.mediaId : '',
      user,
      application,
      revision,
      path,
    ),
    data = playback.data;
  return (
    <section className="grid gap-3 rounded-xl bg-secondary/50 p-4 text-sm">
      <h3 className="font-medium">{attachment.alt}</h3>
      {!open ? (
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={() => setOpen(true)}
        >
          {t.viewFile}
        </Button>
      ) : (
        <>
          {playback.isPending && <p role="status">{t.processing}</p>}
          {(playback.error || expired) && (
            <Button
              type="button"
              variant="outline"
              className="w-fit"
              onClick={() => {
                setExpired(false);
                void playback.refetch();
              }}
            >
              {t.reloadMedia}
            </Button>
          )}
          {data?.mime.startsWith('image/') && (
            <TeachingImage
              src={data.url}
              alt={attachment.alt}
              annotations={attachment.annotations}
            />
          )}
          {data?.sourceKind==='youtube'&&data.youtubeId&&<YoutubeVideo id={data.youtubeId} title={attachment.alt} locale={locale}/>}
          {data?.sourceKind!=='youtube'&&data?.mime.startsWith('video/') && (
            <TeachingVideo
              src={data.url}
              title={attachment.alt}
              onExpired={() => setExpired(true)}
            />
          )}
          {data?.mime === 'application/pdf' && (
            <Button asChild variant="outline" className="w-fit">
              <a href={data.url} target="_blank" rel="noopener noreferrer">
                {t.viewFile}
              </a>
            </Button>
          )}
          {data?.transcript && (
            <div className="grid gap-2">
              <h4 className="font-medium">{t.transcript}</h4>
              <p className="whitespace-pre-line leading-relaxed">
                {data.transcript}
              </p>
            </div>
          )}
        </>
      )}
      {attachment.caption && (
        <p className="text-muted-foreground">{attachment.caption}</p>
      )}
    </section>
  );
}
