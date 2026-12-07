import { notFound } from 'next/navigation';
import { AccessEditor } from '@/features/admin/components/access-editor';
import type { AccessCatalog } from '@/features/admin/types';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount, serverApi } from '@/lib/api/server';

export default async function AccessPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const account = await requireAccount(locale, `/${locale}/admin/access`);
  if (!account.roles) notFound();
  const data = await serverApi<AccessCatalog>('/admin/access', true);
  return <><h2 className="mb-4 text-3xl font-bold tracking-tight">{messages[locale].access}</h2>
    <AccessEditor userId={account.id} locale={locale} initial={data} /></>;
}
