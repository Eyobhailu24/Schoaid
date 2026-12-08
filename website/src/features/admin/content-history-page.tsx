import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
import { ResourceList,type ListResult } from './components/resource-list';
import { adminUi } from './ui-messages';
export async function ContentHistoryPage({ params, searchParams, kind }: {
    params: Promise<{
        locale: string;
        id: string;
    }>;
    searchParams: Promise<Record<string, string | undefined>>;
    kind: 'guide' | 'help';
}) {
    const { locale: language, id } = await params, locale = requireLocale(language), [slug, contentLocale] = id.split('~'), t = adminUi[locale];
    const account = await requireAccount(locale, `/${locale}/admin/content`);
    if (!account.catalog || !['en', 'am'].includes(contentLocale))
        notFound();
    const query = new URLSearchParams({ kind, slug, locale: contentLocale }), endpoint = '/admin/content/history?' + query;
    const values = await searchParams;
    for (const key of ['q', 'sort', 'direction', 'page', 'pageSize', 'status'])
        if (values[key])
            query.set(key, values[key]!);
    const listQuery = new URLSearchParams();
    for (const key of ['q', 'sort', 'direction', 'page', 'pageSize', 'status'])
        if (values[key])
            listQuery.set(key, values[key]!);
    const initial = await serverApi<ListResult>('/admin/content/history?' + query, true);
    return <ResourceList locale={locale} title={t.history} endpoint={endpoint} initial={initial} initialQuery={listQuery.toString()} basePath={`/${locale}/admin/content/${kind === 'guide' ? 'guides' : 'help'}/${id}`} itemQuery="revision" columns={[{ key: 'revision', label: t.history }, { key: 'title', label: t.title }, { key: 'state', label: t.state }]}/>;
}
