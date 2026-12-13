import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
import { notFound } from 'next/navigation';
import { MediaWorkspace } from './components/media-workspace';
export async function GuideMediaPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; mediaId?: string }>;
}) {
  const route = await params,
    locale = requireLocale(route.locale),
    [slug, language] = route.id.split('~'),
    account = await requireAccount(locale, '/' + locale + '/admin/content/guides');
  if (!account.catalog || !slug || !['en', 'am'].includes(language)) notFound();
  return (
    <MediaWorkspace
      locale={locale}
      user={account.id}
      canEdit={account.edit}
      endpoint={'/admin/content/guide/' + encodeURIComponent(slug) + '/' + language + '/media'}
      base={'/' + locale + '/admin/content/guides/' + encodeURIComponent(route.id) + '/media'}
      selected={route.mediaId}
    />
  );
}
