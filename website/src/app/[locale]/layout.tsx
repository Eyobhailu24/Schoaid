import { ThemeProvider } from '@/components/theme-provider';
import { SiteFooter } from '@/components/site-footer';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { messages, locales, type Locale } from '@/i18n/messages';
import { QueryProvider } from '@/lib/query/provider';
import { SiteHeader } from '@/components/site-header';
import { AssistantProvider } from '@/features/help/components/assistant-provider';
import '@/styles/globals.css';
import { siteOrigin, supportEmail } from '@/lib/site';
import { siteMessages } from '@/i18n/site';
import { connection } from 'next/server';

export const metadata: Metadata = { metadataBase: new URL(siteOrigin), title: { default: 'Schoaid', template: '%s | Schoaid' }, icons:{icon:'/icon.svg'}, description: 'Find scholarships for study abroad and track your applications.' };
export function generateStaticParams() { return locales.map((locale) => ({ locale })); }

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  await connection();
  const { locale: language } = await params;
  if (!locales.includes(language as Locale)) notFound();
  const locale = language as Locale;
  setRequestLocale(locale);
  return <html lang={locale} suppressHydrationWarning><body className="min-h-dvh">
    <ThemeProvider><NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Africa/Addis_Ababa">
      <QueryProvider>
       <AssistantProvider locale={locale}>
        <a href="#main-content" className="skip-link">{siteMessages[locale].skip}</a>
        <SiteHeader locale={locale} />
        <div id="main-content" tabIndex={-1} className="min-h-[70dvh]">{children}</div>
        <SiteFooter locale={locale} email={supportEmail} year={new Intl.DateTimeFormat(locale === 'am' ? 'am-ET' : 'en', { year: 'numeric', timeZone: 'UTC' }).format(new Date())}/>
       </AssistantProvider>
      </QueryProvider>
    </NextIntlClientProvider></ThemeProvider>
  </body></html>;
}
