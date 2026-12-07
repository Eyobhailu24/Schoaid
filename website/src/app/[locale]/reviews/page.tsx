import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { PageIntro } from '@/components/page-intro';
import { ReviewPanel } from '@/features/reviews/components/review-panel';
import type { Review } from '@/features/reviews/types';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';

export default async function Reviews({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale); const p=portal[locale]; await requireAccount(locale,`/${locale}/reviews`);
 const [reviews,billing]=await Promise.all([serverApi<Review[]>('/review-requests',true),serverApi<{access:{active:boolean}}>('/billing',true)]);
 return <main className="shell grid gap-4 py-7"><PageIntro title={p.reviews}/><ReviewPanel locale={locale} initial={reviews} active={billing.access.active}/></main>;
}
