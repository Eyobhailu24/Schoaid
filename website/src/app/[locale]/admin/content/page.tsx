import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/page-intro';
import { ContentEditor } from '@/features/admin/components/content-editor';
import { requireLocale } from '@/i18n/locale';
import { portal } from '@/i18n/portal';
import { requireAccount } from '@/lib/api/server';
export default async function Page({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);const account=await requireAccount(locale,`/${locale}/admin/content`);
 if (!account.edit && !account.publish) notFound();
 return <div className="grid gap-4"><PageIntro title={portal[locale].content}/><ContentEditor locale={locale} canPublish={account.publish}/></div>;
}
