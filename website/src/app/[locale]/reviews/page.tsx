import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { listParameters, type ListSearch, type Page } from '@/lib/api/pagination';
import { PageIntro } from '@/components/page-intro';
import { ReviewPanel } from '@/features/reviews/components/review-panel';
import type { Review } from '@/features/reviews/types';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';

export default async function Reviews({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<ListSearch>}) {
 const pagination=listParameters(await searchParams);
 const locale=requireLocale((await params).locale); const p=portal[locale]; const account=await requireAccount(locale,`/${locale}/reviews`);
 const [reviews,billing]=await Promise.all([serverApi<Page<Review>>('/review-requests?'+pagination,true),serverApi<{access:{active:boolean}}>('/billing?pageSize=1',true)]);
 return <main className="shell grid gap-4 py-7"><PageIntro title={p.reviews}/><ReviewPanel key={pagination.toString()} userId={account.id} locale={locale} initial={reviews} active={billing.access.active}/></main>;
}
