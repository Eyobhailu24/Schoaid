import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
import { redirect } from 'next/navigation';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
    }>;
}) { const locale = requireLocale((await params).locale), account = await requireAccount(locale, `/${locale}/admin/billing`); redirect(`/${locale}/admin/billing/${account.plans ? 'prices' : 'adjustments'}`); }
