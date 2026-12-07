import { Card } from "@/components/ui/card";
import { requireAccount, serverApi } from '@/lib/api/server';
import { messages } from '@/i18n/messages';
import { requireLocale } from '@/i18n/locale';
import { adminMessages } from '@/features/admin/messages';
import { CatalogEditor } from '@/features/admin/components/catalog-editor';
import type { EditorialItem } from '@/features/admin/types';

export default async function AdminCatalog({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  const account = await requireAccount(locale, `/${locale}/admin/catalog`);
  if (!account.catalog) return <Card asChild><p className="panel text-muted-foreground">{adminMessages[locale].accessDenied}</p></Card>;
  const data = await serverApi<EditorialItem[]>('/admin/scholarships', true);
  return <><h2 className="mb-4 text-3xl font-bold tracking-tight">{messages[locale].review}</h2>
    <CatalogEditor actor={account} locale={locale} initial={data} /></>;
}
