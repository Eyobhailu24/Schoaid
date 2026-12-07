import { requireLocale } from '@/i18n/locale';
import { privateMetadata } from '@/lib/seo';
import { PasswordRecovery } from '@/features/account/components/password-recovery';

export const metadata = privateMetadata;
export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string; error?: string }> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const locale = requireLocale(route.locale);
  const token = typeof query.token === 'string' && query.token.length <= 512 ? query.token : undefined;
  return <main className="shell py-14"><PasswordRecovery locale={locale} mode="reset" token={token} invalid={Boolean(query.error)}/></main>;
}
