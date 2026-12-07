import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/page-intro';
import { DiscoveryEditor,type Discovery } from '@/features/admin/components/discovery-editor';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';
export default async function Page({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);const account=await requireAccount(locale,`/${locale}/admin/discovery`);
 if (!account.catalog) notFound();
 const initial=await serverApi<Discovery>('/admin/discovery',true);
 return <div className="grid gap-4"><PageIntro title={portal[locale].discovery}/><DiscoveryEditor locale={locale} initial={initial} edit={account.edit} publish={account.publish}/></div>;
}
