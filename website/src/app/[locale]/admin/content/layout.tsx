import { AdminSectionNav } from '@/features/admin/components/admin-section-nav';
import { adminUi } from '@/features/admin/ui-messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
export default async function Layout({ params, children }: {
    params: Promise<{
        locale: string;
    }>;
    children: React.ReactNode;
}) { const locale = requireLocale((await params).locale), t = adminUi[locale]; const account = await requireAccount(locale, `/${locale}/admin/content`); const links = [{ href: `/${locale}/admin/content/guides`, label: t.guides, enabled: true }, { href: `/${locale}/admin/content/help`, label: t.help, enabled: true }]; return <><AdminSectionNav label={t.sections} links={links.filter(link => link.enabled)}/>{children}</>; }
