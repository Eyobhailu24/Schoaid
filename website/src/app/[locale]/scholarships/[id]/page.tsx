import { Card } from "@/components/ui/card";
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Globe2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { countryLabel, dateLabel, Status } from '@/features/catalog/components/listing-card';
import { ProfileFit } from '@/features/catalog/components/profile-fit';
import { ListingActions } from '@/features/catalog/components/listing-actions';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { ApiError } from '@/lib/api/client';
import { serverApi } from '@/lib/api/server';
import type { Listing } from '@/lib/api/types';
import { publishedListing } from '@/lib/api/catalog';
import { publicMetadata } from '@/lib/seo';
import { roadmapMessages } from '@/i18n/roadmaps';

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: language, id } = await params; const locale = requireLocale(language);
  const item = await publishedListing(id, locale);
  return publicMetadata(locale, `/scholarships/${id}`, item.title, `${item.providerName}. ${item.summary}`);
}

export default async function ScholarshipDetails({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: language, id } = await params;
  const locale = requireLocale(language);
  const m = messages[locale];
  const item = await publishedListing(id, locale);
  return <main className="shell py-7">
    <Link href={`/${locale}#scholarships`} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-brand"><ArrowLeft size={16} />{m.browseAll}</Link>
    <section className="enter rounded-[1.65rem] border border-transparent bg-secondary px-6 py-8 sm:p-10">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground"><Globe2 size={17} />{countryLabel(item.country, locale)} · {item.providerName}<Status listing={item} locale={locale} /></div>
      <h1 className="max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl" lang={item.locale}>{item.title}</h1>
      <p className="mt-3 font-medium">{m[item.funding]} · {item.degrees.map((degree) => m[degree]).join(' / ')}</p>
    </section>
    <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_20rem]">
      <div className="grid gap-4">
        {item.locale !== locale && <p className="hint">{m.englishFallback}</p>}
        {([[m.summary, item.summary], [m.eligibility, item.eligibility], [m.funding, item.fundingDetails]] as const).map(([title, text]) =>
          <Card asChild key={title}><section className="panel" key={title}><h2 className="text-xl font-semibold">{title}</h2><p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground" lang={item.locale}>{text}</p></section></Card>)}
        <ProfileFit id={item.id} locale={locale}/>
      </div>
      <Card asChild><aside className="panel flex flex-col gap-4 self-start">
        <div><h2 className="text-lg font-semibold">{m.deadline}</h2><p className="mt-1 text-muted-foreground">{item.deadline ? dateLabel(item.deadline, locale) : m.noDeadline}</p></div>
        <ListingActions id={item.id} locale={locale} />
        <Button asChild variant="outline"><Link href={`/${locale}/scholarships/${item.id}/roadmap`}>{roadmapMessages[locale].title}</Link></Button>
        <Button asChild variant="outline"><a href={item.applicationUrl || item.officialUrl} rel="noopener noreferrer" target="_blank">{m.officialApply}<ArrowUpRight size={16} /></a></Button>
        <a className="text-sm text-brand underline" href={item.officialUrl} rel="noopener noreferrer" target="_blank">{m.source}</a>
        {item.verifiedOn && <p className="hint">{m.verified} · {dateLabel(item.verifiedOn, locale)}</p>}
      </aside></Card>
    </div>
  </main>;
}
