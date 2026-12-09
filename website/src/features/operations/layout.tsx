import { notFound } from 'next/navigation';
import { AdminSectionNav } from '@/features/admin/components/admin-section-nav';
import { requireLocale } from '@/i18n/locale';
import { operationsMessages } from '@/i18n/operations';
import { requireAccount } from '@/lib/api/server';
import type { Area } from './page';
import { assistantMessages } from '@/i18n/assistant';
export async function OperationsLayout({params,area,children}:{params:Promise<{locale:string}>;area:Area;children:React.ReactNode}) {
 const locale=requireLocale((await params).locale),t=operationsMessages[locale],actor=await requireAccount(locale,`/${locale}/admin/${area}`);
 if(area==='discovery'?!actor.catalog:!actor[area])notFound();
 const pages=area==='discovery'?['candidates','sources','runs']:area==='knowledge'?['overview','platform','articles','playground','settings']:['overview','tasks','jobs','runs','schedules'];
 return <><AdminSectionNav label={t[area]} links={pages.map(view=>({href:`/${locale}/admin/${area}/${view}`,label:view==='platform'?assistantMessages[locale].platform:t[view as keyof typeof t]}))}/>{children}</>;
}
