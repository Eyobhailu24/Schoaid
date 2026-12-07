import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/page-intro';
import { AccountLookup } from '@/features/admin/components/account-lookup';
import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
export default async function Page({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);const account=await requireAccount(locale,`/${locale}/admin/accounts`);
 if(!account.support)notFound();
 return <div className="grid gap-4"><PageIntro title={locale==='am'?'መለያዎች':'Accounts'}/><AccountLookup locale={locale}/></div>;
}
