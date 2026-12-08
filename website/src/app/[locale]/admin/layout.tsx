import { AdminNavigation } from '@/components/admin-navigation';
import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
import { privateMetadata } from '@/lib/seo';
import { notFound } from 'next/navigation';
export const metadata = privateMetadata;
export default async function AdminLayout({ children, params }: {
    children: React.ReactNode;
    params: Promise<{
        locale: string;
    }>;
}) {
    const locale = requireLocale((await params).locale);
    const account = await requireAccount(locale, `/${locale}/admin`);
    if (!account.staff)
        notFound();
    return <AdminNavigation locale={locale} account={account}>{children}</AdminNavigation>;
}
