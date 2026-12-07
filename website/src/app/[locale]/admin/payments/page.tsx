import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/page-intro';
import { PaymentQueue } from '@/features/admin/components/service-queues';
import type { PaymentClaim } from '@/features/admin/components/service-queues';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';
export default async function Page({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);const account=await requireAccount(locale,`/${locale}/admin/payments`);
 if (!account.payments) notFound();
 const initial=await serverApi<PaymentClaim[]>('/admin/payments',true);
 return <div className="grid gap-4"><PageIntro title={portal[locale].payments}/><PaymentQueue locale={locale} initial={initial} decide={account.paymentEvidence&&account.paymentDecision}/></div>;
}
