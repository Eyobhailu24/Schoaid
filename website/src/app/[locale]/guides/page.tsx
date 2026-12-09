import { PageNavigation } from '@/components/page-navigation';
import { listParameters, type ListSearch, type Page } from '@/lib/api/pagination';
import { publicMetadata } from '@/lib/seo';
import { siteMessages } from '@/i18n/site';
export const dynamic = 'force-dynamic';
import { Card } from "@/components/ui/card";
import Link from 'next/link';
import { ArrowUpRight, BookOpen, LockKeyhole } from 'lucide-react';
import { PageIntro } from '@/components/page-intro';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { serverApi } from '@/lib/api/server';

export default async function Guides({ params, searchParams }: { params: Promise<{locale:string}>; searchParams: Promise<ListSearch> }) {
  const search = await searchParams;
  const pagination = listParameters(search);
  const locale = requireLocale((await params).locale);
  const p = portal[locale];
  const guides = await serverApi<Page<{slug:string;title:string;locale:string;level:string}>>(`/guides?locale=${locale}&${pagination}`);
  return <main className="shell grid gap-5 py-7"><PageIntro title={p.guides} body={p.guidesCopy}/>
    <section className="grid gap-3 sm:grid-cols-2">
      {guides.items.map((guide)=><Card asChild key={guide.slug}><Link key={guide.slug} href={`/${locale}/guides/${guide.slug}`} className="panel lift flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-brand">
          {guide.level==='premium' ? <LockKeyhole size={19} aria-hidden /> : <BookOpen size={19} aria-hidden />}
        </span>
        <div><span className="hint">{guide.level==='premium' ? p.locked : p.free}</span><h2 className="font-semibold" lang={guide.locale}>{guide.title}</h2></div>
        <ArrowUpRight size={17} className="ml-auto text-brand" aria-hidden />
      </Link></Card>)}
      {!guides.items.length && <Card asChild><p className="panel text-muted-foreground">{p.empty}</p></Card>}
    </section>
    <PageNavigation data={guides} locale={locale} path={`/${locale}/guides`}/>
  </main>;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale); const t = siteMessages[locale];
  return publicMetadata(locale, '/guides', t.guides, t.guidesDescription);
}
