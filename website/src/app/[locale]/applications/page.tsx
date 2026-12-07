import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { Checklists } from '@/features/applications/components/checklists';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount, serverApi } from '@/lib/api/server';
import type { Application } from '@/lib/api/types';

export default async function ApplicationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const account = await requireAccount(locale, `/${locale}/applications`);
  const data = await serverApi<Application[]>(`/applications?locale=${locale}`, true);
  return <main className="shell py-8">
    <h1 className="mb-5 text-3xl font-bold">{messages[locale].applications}</h1>
    <Checklists userId={account.id} initial={data} locale={locale} />
  </main>;
}
