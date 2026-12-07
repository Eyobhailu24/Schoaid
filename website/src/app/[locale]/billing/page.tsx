import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { PageIntro } from '@/components/page-intro';
import { BillingPanel } from '@/features/billing/components/billing-panel';
import type { Billing, Plans } from '@/features/billing/types';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount, serverApi } from '@/lib/api/server';

export default async function BillingPage({ params,searchParams }: { params:Promise<{locale:string}>; searchParams:Promise<{payment?:string}> }) {
  const locale=requireLocale((await params).locale);
  const payment=(await searchParams).payment;
  const returning=typeof payment==='string' && /^ES[a-f0-9]{24}$/.test(payment) ? payment : undefined;
  await requireAccount(locale,`/${locale}/billing`);
  const [plans, billing]=await Promise.all([serverApi<Plans>('/billing/plans'),serverApi<Billing>('/billing',true)]);
  const p=portal[locale];
  return <main className="shell grid gap-4 py-7"><PageIntro title={p.billing} body={billing.access.active?p.active:p.renewal}/>
    <BillingPanel locale={locale} plans={plans} initial={billing} returning={returning}/>
  </main>;
}
