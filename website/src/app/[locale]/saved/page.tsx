import { PageNavigation } from '@/components/page-navigation';
import { listParameters, type ListSearch, type Page } from '@/lib/api/pagination';
import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { Card } from "@/components/ui/card";
import { ListingCard } from '@/features/catalog/components/listing-card';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount, serverApi } from '@/lib/api/server';
import type { Listing } from '@/lib/api/types';

export default async function SavedPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<ListSearch> }) {
  const search = await searchParams;
  const pagination = listParameters(search);
  const locale = requireLocale((await params).locale);
  await requireAccount(locale, `/${locale}/saved`);
  const saved = await serverApi<Page<Listing>>(`/saved?locale=${locale}&${pagination}`, true);
  const m = messages[locale];
  return <main className="shell py-8">
    <h1 className="mb-5 text-3xl font-bold">{m.saved}</h1>
    {saved.items.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{saved.items.map((item) => <ListingCard key={item.id} listing={item} locale={locale} />)}</div>
      : <Card asChild><p className="panel text-muted-foreground">{m.noSaved}</p></Card>}
    <PageNavigation data={saved} locale={locale} path={`/${locale}/saved`}/>
  </main>;
}
