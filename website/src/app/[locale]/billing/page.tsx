import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { listParameters, type ListSearch } from '@/lib/api/pagination';
import { PageIntro } from '@/components/page-intro';
import { BillingPanel } from '@/features/billing/components/billing-panel';
import type { Billing, Plans } from '@/features/billing/types';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount, serverApi } from '@/lib/api/server';

export default async function BillingPage({ params,searchParams }: { params:Promise<{locale:string}>; searchParams:Promise<ListSearch> }) {
  const locale=requireLocale((await params).locale);
  const search=await searchParams;
  const pagination=listParameters(search);
  const payment=search.payment;
  const returning=typeof payment==='string' && /^ES[a-f0-9]{24}$/.test(payment) ? payment : undefined;
  const account = await requireAccount(locale,`/${locale}/billing`);
  const [plans, billing]=await Promise.all([serverApi<Plans>('/billing/plans'),serverApi<Billing>('/billing?'+pagination,true)]);
  const p=portal[locale];
  return <main className="shell grid gap-4 py-7"><PageIntro title={p.billing} body={billing.access.active?p.active:p.renewal}/>
    <BillingPanel key={pagination.toString()} userId={account.id} locale={locale} plans={plans} initial={billing} returning={returning}/>
  </main>;
}
