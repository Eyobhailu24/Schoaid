import { Card } from "@/components/ui/card";
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { PageIntro } from '@/components/page-intro';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { ApiError } from '@/lib/api/client';
import { serverApi } from '@/lib/api/server';
import { publicMetadata } from '@/lib/seo';
import { siteMessages } from '@/i18n/site';
import type { Locale } from '@/i18n/messages';

import { GuideMedia } from '@/features/teaching-media/components/guide-media';
import type { Attachment } from '@/features/roadmaps/types';
type Guide = { title:string;locale:string;locked:boolean;sources:string[];steps:{key:string;title:string;instructions:string;field:string|null;example:string|null;url:string|null;media?:Attachment[]}[] };
const getGuide = cache(async (slug: string, locale: Locale) => serverApi<Guide>(`/guides/${encodeURIComponent(slug)}?locale=${locale}`,true).catch((error: unknown) => {
  if (error instanceof ApiError && error.status === 404) notFound();
  throw error;
}));

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const route = await params; const locale = requireLocale(route.locale);
  const guide = await getGuide(route.slug, locale);
  return publicMetadata(locale, `/guides/${encodeURIComponent(route.slug)}`, guide.title, siteMessages[locale].guidesDescription);
}

export default async function GuidePage({ params }: { params: Promise<{locale:string;slug:string}> }) {
  const route = await params;
  const locale = requireLocale(route.locale);
  const p = portal[locale];
  const guide = await getGuide(route.slug, locale);
  return <main className="shell grid gap-5 py-7"><PageIntro title={guide.title}/>
    {guide.locked ? <Card asChild><section className="panel">
      <h2 className="text-xl font-semibold">{p.locked}</h2><p className="mt-2 text-muted-foreground">{p.premiumCopy}</p>
      <Button asChild className="mt-4"><Link href={`/${locale}/pricing`}>{p.premium}</Link></Button>
    </section></Card> : <ol lang={guide.locale} className="grid gap-3">
      {guide.steps.map((step,index)=><Card asChild key={step.key}><li key={step.key} className="panel">
        <div className="flex items-baseline gap-3"><span className="rounded-full bg-secondary px-2.5 py-1 text-sm font-semibold text-brand">{index+1}</span>
          <h2 className="text-lg font-semibold">{step.title}</h2></div>
        <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{step.instructions}</p>
        {step.field && <p className="mt-3 text-sm font-medium">{step.field}</p>}
        {step.example && <blockquote className="mt-2 whitespace-pre-line rounded-xl bg-secondary p-4 text-sm">{step.example}</blockquote>}
        {step.url && <a className="mt-3 inline-block text-sm font-semibold text-brand underline" href={step.url} target="_blank" rel="noreferrer">{p.open}</a>}
        {!!step.media?.length&&<GuideMedia slug={route.slug} locale={locale} items={step.media}/>}
      </li></Card>)}
    </ol>}
  </main>;
}
