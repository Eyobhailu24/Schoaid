import Link from 'next/link';
import { requireLocale } from '@/i18n/locale';
import { roadmapMessages } from '@/i18n/roadmaps';
import { serverApi } from '@/lib/api/server';
import { publishedListing } from '@/lib/api/catalog';
import type { Preview } from '@/features/roadmaps/types';
import { RoadmapPreview } from '@/features/roadmaps/components/roadmap-preview';
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: language, id } = await params,
    locale = requireLocale(language),
    t = roadmapMessages[locale];
  const [listing, items] = await Promise.all([
    publishedListing(id, locale),
    serverApi<Preview[]>(`/scholarships/${id}/roadmaps?locale=${locale}`),
  ]);
  return (
    <main className="shell grid gap-5 py-7">
      <Link
        href={`/${locale}/scholarships/${id}`}
        className="text-sm font-medium text-primary"
      >
        {listing.title}
      </Link>
      <h1 className="text-3xl font-bold tracking-tight">{t.title}</h1>
      <RoadmapPreview locale={locale} cycle={id} items={items} />
    </main>
  );
}
