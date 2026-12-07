import Image from 'next/image';
import { portal } from '@/i18n/portal';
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
  return <main className="grid min-h-[calc(100svh-80px)] lg:grid-cols-2">
    <section className="relative hidden overflow-hidden bg-secondary lg:block">
      <Image src="/quad-hero.webp" alt="" fill sizes="50vw" className="object-cover"/>
      <div className="absolute inset-0 bg-gradient-to-t from-[#071629]/95 via-[#071629]/15 to-transparent"/>
      <div className="enter absolute inset-x-10 bottom-14 max-w-lg text-white">
        <h1 className="text-5xl font-semibold leading-tight tracking-tight">{portal[locale].headline}</h1>
        <p className="mt-5 text-base leading-relaxed text-blue-100">{portal[locale].lead}</p>
      </div>
    </section>
    <section className="flex items-center px-5 py-12 sm:px-10"><SignInForm next={target} {...providers} locale={locale} /></section></main>;
}
