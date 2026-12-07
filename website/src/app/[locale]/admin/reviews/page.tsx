import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/page-intro';
import { StaffReviews } from '@/features/admin/components/service-queues';
import type { Review } from '@/features/reviews/types';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';
export default async function Page({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);const account=await requireAccount(locale,`/${locale}/admin/reviews`);
 if (!account.reviews) notFound();
 const initial=await serverApi<Review[]>('/admin/reviews',true);
 return <div className="grid gap-4"><PageIntro title={portal[locale].reviews}/><StaffReviews locale={locale} initial={initial} files={account.reviewFiles} respond={account.reviewRespond}/></div>;
}
