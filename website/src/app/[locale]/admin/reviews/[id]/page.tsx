import { ReviewDetail } from '@/features/admin/components/review-detail';
import type { Review } from '@/features/reviews/types';
import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
        id: string;
    }>;
}) { const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/reviews/${id}`); if (!account.reviews)
    notFound(); const item = await serverApi<Review>('/admin/reviews/' + encodeURIComponent(id), true); return <ReviewDetail locale={locale} item={item}/>; }
