import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
import { BillingDetail,type BillingItem } from './components/billing-detail';
export async function BillingDetailPage({ params, kind, create = false }: {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
    kind: 'plans' | 'prices' | 'adjustments' | 'reconciliation';
    create?: boolean;
}) {
    const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/billing/${kind}`);
    if (['plans', 'prices'].includes(kind) ? !account.plans : !account.refunds)
        notFound();
    const item = create ? undefined : await serverApi<BillingItem>(`/admin/billing/${kind}/${encodeURIComponent(id!)}`, true);
    return <BillingDetail locale={locale} kind={kind} item={item}/>;
}
