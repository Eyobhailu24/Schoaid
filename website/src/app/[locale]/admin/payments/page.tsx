import { requireLocale } from '@/i18n/locale';
import { redirect } from 'next/navigation';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
    }>;
}) { const locale = requireLocale((await params).locale); redirect(`/${locale}/admin/payments/needs-review`); }
