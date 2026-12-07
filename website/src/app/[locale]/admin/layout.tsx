import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { notFound } from 'next/navigation';
import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
import { AdminNavigation } from '@/components/admin-navigation';

export default async function AdminLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);const account=await requireAccount(locale,`/${locale}/admin`);
 if(!account.staff)notFound();
 return <main className="admin-shell"><AdminNavigation locale={locale} account={account}/>
   <div className="admin-workspace enter">{children}</div>
 </main>;
}
