import { requireLocale } from '@/i18n/locale';
import { siteMessages } from '@/i18n/site';
import { privateMetadata } from '@/lib/seo';
import { PasswordRecovery } from '@/features/account/components/password-recovery';

export const metadata = privateMetadata;
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale);
  return <main className="shell py-14" aria-label={siteMessages[locale].forgotTitle}><PasswordRecovery locale={locale} mode="request"/></main>;
}
