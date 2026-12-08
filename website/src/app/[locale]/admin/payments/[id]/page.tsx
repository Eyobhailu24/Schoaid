import type { PaymentClaim } from '@/features/admin/components/payment-decision';
import { PaymentDetail } from '@/features/admin/components/payment-detail';
import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
        id: string;
    }>;
}) { const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/payments/${id}`); if (!account.payments)
    notFound(); const item = await serverApi<PaymentClaim>('/admin/payments/' + encodeURIComponent(id), true); return <PaymentDetail locale={locale} item={item}/>; }
