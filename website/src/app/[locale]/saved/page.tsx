import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { Card } from "@/components/ui/card";
import { ListingCard } from '@/features/catalog/components/listing-card';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount, serverApi } from '@/lib/api/server';
import type { Listing } from '@/lib/api/types';

export default async function SavedPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  await requireAccount(locale, `/${locale}/saved`);
  const saved = await serverApi<Listing[]>(`/saved?locale=${locale}`, true);
  const m = messages[locale];
  return <main className="shell py-8">
    <h1 className="mb-5 text-3xl font-bold">{m.saved}</h1>
    {saved.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{saved.map((item) => <ListingCard key={item.id} listing={item} locale={locale} />)}</div>
      : <Card asChild><p className="panel text-muted-foreground">{m.noSaved}</p></Card>}
  </main>;
}
