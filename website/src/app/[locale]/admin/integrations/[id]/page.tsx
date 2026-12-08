import { Button } from '@/components/ui/button';
import { operationsMessages } from '@/i18n/operations';
import { IntegrationStatus,type Readiness } from '@/features/admin/components/integration-status';
import { adminUi } from '@/features/admin/ui-messages';
import { integrationMessages } from '@/i18n/integrations';
import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import Link from 'next/link';
import { notFound } from 'next/navigation';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
        id: string;
    }>;
}) { const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/integrations/${id}`); if (!account.roles)
    notFound(); const data = await serverApi<Readiness>('/admin/integrations', true), item = data.integrations.find(item => item.id === id); if (!item)
    notFound(); const t = adminUi[locale], i = integrationMessages[locale]; return <section className='grid gap-4'><Button asChild variant='ghost' className='justify-self-start'><Link href={`/${locale}/admin/integrations`}>{t.back}</Link></Button><h1 className='text-3xl font-bold'>{i[id as keyof typeof i] ?? id}</h1><IntegrationStatus locale={locale} data={{ ...data, integrations: [item] }}/>{id === 'discovery' && account.automation && <Button asChild variant="outline" className="justify-self-start"><Link href={`/${locale}/admin/automation/schedules`}>{operationsMessages[locale].schedules}</Link></Button>}</section>; }
