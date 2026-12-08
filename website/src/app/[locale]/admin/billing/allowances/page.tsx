import { ReviewAllowances } from '@/features/admin/components/review-allowances';
import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
    }>;
}) { const locale = requireLocale((await params).locale), account = await requireAccount(locale, `/${locale}/admin/billing/allowances`); if (!account.plans)
    notFound(); const settings = await serverApi<{
    reviews: {
        document: number;
        essay: number;
    };
}>('/admin/billing/settings', true); return <ReviewAllowances locale={locale} initial={settings.reviews}/>; }
