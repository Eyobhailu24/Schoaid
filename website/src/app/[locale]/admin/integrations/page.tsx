import { ResourceList,type ListResult } from '@/features/admin/components/resource-list';
import { adminUi } from '@/features/admin/ui-messages';
import { integrationMessages } from '@/i18n/integrations';
import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
export default async function Page({ params, searchParams }: {
    params: Promise<{
        locale: string;
    }>;
    searchParams: Promise<Record<string, string | undefined>>;
}) { const locale = requireLocale((await params).locale), account = await requireAccount(locale, `/${locale}/admin/integrations`); if (!account.roles)
    notFound(); const values = await searchParams, query = new URLSearchParams(); for (const key of ['q', 'sort', 'direction', 'page', 'pageSize', 'status'])
    if (values[key])
        query.set(key, values[key]!); const initial = await serverApi<ListResult>('/admin/integrations/list?' + query, true), t = adminUi[locale], i = integrationMessages[locale]; return <ResourceList locale={locale} title={i.title} endpoint='/admin/integrations/list' basePath={`/${locale}/admin/integrations`} initial={initial} initialQuery={query.toString()} columns={[{ key: 'name', label: t.name }, { key: 'status', label: t.status }]} statuses={['configured', 'missing', 'invalid'].map(value => ({ value, label: i[value as 'configured' | 'missing' | 'invalid'] }))}/>; }
