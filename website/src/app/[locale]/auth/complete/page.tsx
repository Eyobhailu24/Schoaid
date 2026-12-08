import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
import type { Account } from '@/lib/api/types';
import { redirect } from 'next/navigation';
export default async function Complete({ params, searchParams }: {
    params: Promise<{
        locale: string;
    }>;
    searchParams: Promise<{
        next?: string;
    }>;
}) {
    const locale = requireLocale((await params).locale), account = await requireAccount(locale, `/${locale}/auth/complete`);
    const { next } = await searchParams;
    let target = account.staff ? `/${locale}/admin` : `/${locale}/dashboard`;
    if (next && next.startsWith(`/${locale}/`) && !/[\\\u0000-\u001f]/.test(next) && !/^\/(en|am)\/(auth|sign-in|verify-email|telegram)(\/|\?|$)/.test(next)) {
        const path = next.split('?')[0], admin = `/${locale}/admin`;
        const capabilities: Record<string, keyof Account> = {
            discovery:'catalog',knowledge:'knowledge',automation:'automation',catalog: 'catalog', accounts: 'support', access: 'roles', integrations: 'roles', content: 'catalog', profile: 'staff', payments: 'payments', reviews: 'reviews', billing: 'plans'
        };
        const section = path.slice(admin.length + 1).split('/')[0];
        const allowed = path === admin ? account.staff : path.startsWith(admin + '/') ? account.staff &&
            (section === 'billing' ? (account.plans || account.refunds) : section === 'content' ? (account.catalog || account.edit || account.publish) : !!account[capabilities[section]]) : true;
        if (allowed && next !== `/${locale}/` && next !== `/${locale}` && !(account.staff && path === `/${locale}/dashboard`))
            target = next;
    }
    redirect(target);
}
