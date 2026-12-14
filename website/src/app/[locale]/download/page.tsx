import { requireLocale } from '@/i18n/locale';
import { downloadMessages } from '@/i18n/downloads';
import { publicMetadata } from '@/lib/seo';
import { readReleases } from '@/features/downloads/api';
import { DownloadPage } from '@/features/downloads/components/download-page';
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale),
    t = downloadMessages[locale];
  return publicMetadata(locale, '/download', t.nav, t.description);
}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale),
    data = await readReleases();
  return <DownloadPage locale={locale} {...data} />;
}
