import { SignInForm } from '@/features/account/components/sign-in-form';
import { requireLocale } from '@/i18n/locale';
import { currentAccount,serverApi } from '@/lib/api/server';
import { privateMetadata } from '@/lib/seo';
import { redirect } from 'next/navigation';
export const metadata = privateMetadata;
export default async function SignInPage({ params, searchParams }: {
    params: Promise<{
        locale: string;
    }>;
    searchParams: Promise<{
        next?: string;reauth?:string;
    }>;
}) {
    const [{ locale: language }, { next,reauth }] = await Promise.all([params, searchParams]);
    const locale = requireLocale(language);
    const target = typeof next === 'string' && next.startsWith(`/${locale}/`) && !/[\\\u0000-\u001f]/.test(next)
        ? `/${locale}/auth/complete?next=${encodeURIComponent(next)}` : `/${locale}/auth/complete`;
    if (await currentAccount()&&reauth!=='1')
        redirect(target);
    const providers = await serverApi<{
        google: boolean;
        facebook: boolean;
        telegram: boolean;
        emailPassword: boolean;
    }>('/auth-providers')
        .catch(() => ({
        google: false, facebook: false, telegram: false, emailPassword: false
    }));
    return <main className="shell py-14"><SignInForm reauth={reauth==='1'} next={target} {...providers} locale={locale}/></main>;
}
