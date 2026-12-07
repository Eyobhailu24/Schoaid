import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { FormSelect, FormSelectOption } from "@/components/ui/form-select";
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, BookOpen, Compass, ListChecks, Search, GraduationCap, Globe2, BookOpenCheck, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { countryLabel, ListingCard } from '@/features/catalog/components/listing-card';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { serverApi } from '@/lib/api/server';
import type { CatalogPage } from '@/lib/api/types';
import { publicMetadata } from '@/lib/seo';
import { siteMessages } from '@/i18n/site';

export async function generateMetadata({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const locale = requireLocale(route.locale); const t = siteMessages[locale];
  return publicMetadata(locale, '', t.homeTitle, t.homeDescription, !Object.keys(query).length);
}

const filterValues = {
  degree: ['bachelor', 'master', 'doctorate'],
  funding: ['full', 'partial', 'unknown'],
  status: ['open', 'upcoming', 'closed', 'check-source'],
  country: ['AU', 'BE', 'CA', 'CN', 'CZ', 'DE', 'FI', 'GB', 'HU', 'JP', 'KR', 'NL', 'SA', 'SE', 'TR', 'AE', 'US'],
} as const;

export default async function Home({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale: language }, query] = await Promise.all([params, searchParams]);
  const locale = requireLocale(language);
  const m = messages[locale];
  const p = portal[locale];
  const queryString = new URLSearchParams({ locale });
  if (typeof query.q === 'string' && query.q.trim()) queryString.set('q', query.q.trim().slice(0, 100));
  for (const [key, allowed] of Object.entries(filterValues)) {
    const flag = query[key];
    if (typeof flag === 'string' && (allowed as readonly string[]).includes(flag)) queryString.set(key, flag);
  }
  const page = Math.min(200, Math.max(1, Number.parseInt(String(query.page), 10) || 1));
  queryString.set('page', String(page));
  const catalog = await serverApi<CatalogPage>(`/scholarships?${queryString}`);
  function pageHref(target: number) {
    const next = new URLSearchParams(queryString);
    next.delete('locale');
    next.set('page', String(target));
    return `/${locale}?${next}#scholarships`;
  }
  return <main>
    <section className="home-hero">
      <div className="hero-arch" aria-hidden="true"/>
      <div className="hero-campus"><Image src="/quad-hero-hd.webp" alt="" fill preload quality={90} sizes="100vw" className="object-cover object-[center_58%]"/></div>
      <div className="hero-content">
        <div className="hero-orbit" aria-hidden="true">
          {[GraduationCap,Globe2,BookOpenCheck,Send].map((Icon,index)=><span key={index} className="orbit-item"><Icon size={23} strokeWidth={1.6}/></span>)}
        </div>
        <div className="enter">
          <h1 className="hero-heading">{locale==='en'?<>Study abroad.<br/><span>Start with a scholarship.</span></>:<>በውጭ አገር ለመማር።<br/><span>ዕድልዎን ያግኙ።</span></>}</h1>
          <p className="mx-auto mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">{p.lead}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button asChild className="min-h-12 px-6"><Link href="#scholarships">{p.explore}<ArrowUpRight size={17}/></Link></Button>
            <Button asChild variant="outline" className="min-h-12 px-6"><Link href={`/${locale}/guides`}>{p.guides}<BookOpen size={17}/></Link></Button>
          </div>
        </div>
      </div>
      <a href="#scholarships" aria-label={p.explore} className="absolute bottom-6 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full bg-card text-primary backdrop-blur-md"><ArrowDown size={18}/></a>
    </section>
    <section aria-label={p.workspace} className="shell stagger grid gap-4 py-7 sm:grid-cols-3">
      {([['#scholarships',m.discover,Compass],[`/${locale}/guides`,p.guides,BookOpen],[`/${locale}/dashboard`,p.dashboard,ListChecks]] as const).map(([href,title,Icon])=>
        <Card asChild key={href}><Link key={href} href={href} className="panel lift flex min-h-24 items-center gap-4">
          <span className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><Icon size={21}/></span>
          <span className="font-semibold">{title}</span><ArrowUpRight size={18} className="ml-auto text-muted-foreground"/>
        </Link></Card>)}
    </section>
    <section id="scholarships" className="shell scroll-mt-24 py-7 lg:py-12">
      <h2 className="mb-5 text-3xl font-bold tracking-tight">{m.featured}</h2>
      <Card asChild><form action={`/${locale}#scholarships`} className="panel mb-6 grid gap-3 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]">
        <Label className="label"><span>{m.search}</span><Input className="field" name="q" defaultValue={queryString.get('q') ?? ''} maxLength={100} placeholder={m.searchHint} /></Label>
        {Object.entries(filterValues).map(([key, options]) => (
          <Label className="label" key={key}>
            <span>{key === 'country' ? m.destination : key === 'funding' ? m.funding : key === 'status' ? m.filters : m.allLevels}</span>
            <FormSelect name={key} className="field" defaultValue={queryString.get(key) ?? ''}>
              <FormSelectOption value="">{key === 'country' ? m.allCountries : key === 'funding' ? m.allFunding : key === 'status' ? m.allStatuses : m.allLevels}</FormSelectOption>
              {options.map((value) => <FormSelectOption key={value} value={value}>{key === 'country' ? countryLabel(value, locale) : m[value as keyof Omit<typeof m, 'tasks'>]}</FormSelectOption>)}
            </FormSelect>
          </Label>
        ))}
        <Button type="submit" className="self-end min-h-11"><Search size={16} aria-hidden />{m.search}</Button>
      </form></Card>
      {catalog.items.length ? <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {catalog.items.map((listing) => <ListingCard key={listing.id} listing={listing} locale={locale} />)}
      </div> : <Card asChild><p className="panel text-muted-foreground">{m.noResults}</p></Card>}
      <nav className="mt-5 flex gap-2" aria-label={m.scholarships}>
        {page > 1 && <Button variant="outline" asChild><Link href={pageHref(page - 1)}>{m.previous}</Link></Button>}
        {catalog.hasNext && page < 200 && <Button variant="outline" asChild><Link href={pageHref(page + 1)}>{m.next}</Link></Button>}
      </nav>
    </section>
  </main>;
}
