import { privateMetadata } from '@/lib/seo';
export const metadata = privateMetadata;
import { SignInForm } from '@/features/account/components/sign-in-form';
import { requireLocale } from '@/i18n/locale';
import { serverApi } from '@/lib/api/server';

export default async function SignInPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const [{ locale: language }, { next }] = await Promise.all([params, searchParams]);
  const locale = requireLocale(language);
  const target = typeof next === 'string' && next.startsWith(`/${locale}/`) && !/[\\\u0000-\u001f]/.test(next)
    ? next : `/${locale}`;
  const providers = await serverApi<{ google: boolean; facebook:boolean; telegram:boolean; emailPassword: boolean }>('/auth-providers')
    .catch(() => ({ google: false, facebook:false, telegram:false, emailPassword: false }));
  return <main className="shell py-14"><SignInForm next={target} {...providers} locale={locale}/></main>;
}
