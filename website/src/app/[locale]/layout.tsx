import { ThemeProvider } from '@/components/theme-provider';
import { Logo } from '@/components/logo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { messages, locales, type Locale } from '@/i18n/messages';
import { QueryProvider } from '@/lib/query/provider';
import { SiteHeader } from '@/components/site-header';
import '@/styles/globals.css';

export const metadata: Metadata = { title: { default: 'Schoaid', template: '%s | Schoaid' }, icons:{icon:'/icon.svg'}, description: 'Find scholarships for study abroad and track your applications.' };
export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: language } = await params;
  if (!locales.includes(language as Locale)) notFound();
  const locale = language as Locale;
  setRequestLocale(locale);
  return <html lang={locale} suppressHydrationWarning><body className="min-h-dvh">
    <ThemeProvider><NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Africa/Addis_Ababa">
      <QueryProvider>
        <SiteHeader locale={locale} />
        <div className="min-h-[70dvh]">{children}</div>
        <footer className="site-footer mt-12 py-8">
          <div className="shell flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <Link href={`/${locale}`} className="font-semibold text-ink"><Logo/></Link>
            <Link href={`/${locale}#scholarships`} className="hover:underline">{messages[locale].browseAll}</Link>
          </div>
        </footer>
      </QueryProvider>
    </NextIntlClientProvider></ThemeProvider>
  </body></html>;
}
