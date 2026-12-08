import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
import { CatalogDetail } from './components/catalog-detail';
import type { EditorialItem } from './types';
export async function CatalogDetailPage({ params, create = false }: {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
    create?: boolean;
}) {
    const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/catalog`);
    if (!account.catalog || create && !account.edit)
        notFound();
    const item = create ? undefined : await serverApi<EditorialItem>('/admin/scholarships/' + encodeURIComponent(id!), true);
    return <CatalogDetail locale={locale} item={item}/>;
}
