'use client';
import { authClient } from '@/lib/api/auth';
import { MediaView } from '@/features/roadmaps/components/media-view';
import type { Attachment } from '@/features/roadmaps/types';
import type { Locale } from '@/i18n/messages';
export function GuideMedia({
  slug,
  locale,
  items,
}: {
  slug: string;
  locale: Locale;
  items: Attachment[];
}) {
  const user = authClient.useSession().data?.user.id;
  return (
    <div className="grid gap-3">
      {items.map((m) => (
        <MediaView
          key={m.mediaId}
          locale={locale}
          user={user ?? 'guest'}
          attachment={m}
          path={'/guides/' + encodeURIComponent(slug) + '/media/' + m.mediaId + '?locale=' + locale}
        />
      ))}
    </div>
  );
}
