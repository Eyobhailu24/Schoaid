import { AdminSectionNav } from '@/features/admin/components/admin-section-nav';
import { adminUi } from '@/features/admin/ui-messages';
import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
export default async function Layout({ params, children }: {
    params: Promise<{
        locale: string;
    }>;
    children: React.ReactNode;
}) { const locale = requireLocale((await params).locale), t = adminUi[locale]; const account = await requireAccount(locale, `/${locale}/admin/billing`); const links = [{ href: `/${locale}/admin/billing/plans`, label: t.plans, enabled: account.plans }, { href: `/${locale}/admin/billing/prices`, label: t.prices, enabled: account.plans }, { href: `/${locale}/admin/billing/allowances`, label: t.allowances, enabled: account.plans }, { href: `/${locale}/admin/billing/adjustments`, label: t.adjustments, enabled: account.refunds }, { href: `/${locale}/admin/billing/reconciliation`, label: t.reconciliation, enabled: account.refunds }]; return <><AdminSectionNav label={t.sections} links={links.filter(link => link.enabled)}/>{children}</>; }
