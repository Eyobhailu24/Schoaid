import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { paginationMessages } from '@/i18n/pagination';
import { PageNavigation } from '@/components/page-navigation';
import { applicationFilter, listParameters, type ListSearch, type Page } from '@/lib/api/pagination';
import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { Checklists } from '@/features/applications/components/checklists';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount, serverApi } from '@/lib/api/server';
import type { Application } from '@/lib/api/types';

export default async function ApplicationsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<ListSearch> }) {
  const search = await searchParams;
  const pagination = listParameters(search);
  const application = applicationFilter(search.application);
  if(application) pagination.set('application',application);
  const locale = requireLocale((await params).locale);
  const account = await requireAccount(locale, `/${locale}/applications`);
  const data = await serverApi<Page<Application>>(`/applications?locale=${locale}&${pagination}`, true);
  return <main className="shell py-8">
    <h1 className="mb-5 text-3xl font-bold">{messages[locale].applications}</h1>
    <Checklists key={pagination.toString()} userId={account.id} initial={data} locale={locale} application={application} />
    <PageNavigation data={data} locale={locale} path={`/${locale}/applications`} query={pagination.toString()}/>
    {application && <Button asChild variant="ghost"><Link href={`/${locale}/applications`}>{paginationMessages[locale].all}</Link></Button>}
  </main>;
}
