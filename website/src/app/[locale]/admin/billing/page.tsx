import { workspaceMessages } from '@/i18n/workspace';
import { notFound } from 'next/navigation';
import { requireAccount } from '@/lib/api/server';
import { requireLocale } from '@/i18n/locale';
import { PageIntro } from '@/components/page-intro';
import { BillingSettings } from '@/features/admin/components/billing-settings';
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const locale=requireLocale((await params).locale);const user=await requireAccount(locale,'/'+locale+'/admin/billing');
 if(!user.plans&&!user.refunds)notFound();
 return <div className="grid gap-4"><PageIntro title={workspaceMessages[locale].billingManagement}/><BillingSettings locale={locale} plans={user.plans} refunds={user.refunds}/></div>;
}
