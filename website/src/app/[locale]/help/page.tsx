import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { paginationMessages } from '@/i18n/pagination';
import { PageNavigation } from '@/components/page-navigation';
import { articleFilter, listParameters, type ListSearch, type Page } from '@/lib/api/pagination';
import { publicMetadata } from '@/lib/seo';
import { siteMessages } from '@/i18n/site';
export const dynamic = 'force-dynamic';
import { Card } from "@/components/ui/card";
import { PageIntro } from '@/components/page-intro';
import { HelpAssistant } from '@/features/help/components/help-assistant';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { serverApi } from '@/lib/api/server';

export default async function Help({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<ListSearch> }) {
  const search = await searchParams;
  const pagination = listParameters(search);
  const article = articleFilter(search.article);
  if(article) pagination.set('article',article);
  const locale = requireLocale((await params).locale);
  const p = portal[locale];
  const articles = await serverApi<Page<{ slug: string; title: string; answer: string }>>(`/help/articles?locale=${locale}&${pagination}`);
  return <main className="shell grid gap-5 py-7"><PageIntro title={p.help} body={p.helpCopy} />
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1fr]">
      <div><Card asChild><section className="panel divide-y divide-line">{articles.items.length ? articles.items.map((article) =>
        <details key={article.slug} id={article.slug} open className="scroll-mt-6 py-4 first:pt-0 last:pb-0">
          <summary className="cursor-pointer font-semibold">{article.title}</summary>
          <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">{article.answer}</p>
        </details>) : <p>{p.empty}</p>}</section></Card>
      <PageNavigation data={articles} locale={locale} path={`/${locale}/help`} query={pagination.toString()}/>
      {article && <Button asChild variant="ghost"><Link href={`/${locale}/help`}>{paginationMessages[locale].all}</Link></Button>}
      </div>
      <HelpAssistant locale={locale}/>
    </div>
  </main>;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale); const t = siteMessages[locale];
  return publicMetadata(locale, '/help', t.help, t.helpDescription);
}
