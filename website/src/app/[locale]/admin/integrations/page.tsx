import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/page-intro';
import { requireLocale } from '@/i18n/locale';
import { integrationMessages } from '@/i18n/integrations';
import { requireAccount, serverApi } from '@/lib/api/server';
import { IntegrationStatus, type Readiness } from '@/features/admin/components/integration-status';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale); const t = integrationMessages[locale];
  const account = await requireAccount(locale, `/${locale}/admin/integrations`); if (!account.roles) notFound();
  const data = await serverApi<Readiness>('/admin/integrations', true);
  return <div className="grid gap-5"><PageIntro title={t.title} body={t.lead}/><IntegrationStatus locale={locale} data={data}/></div>;
}
