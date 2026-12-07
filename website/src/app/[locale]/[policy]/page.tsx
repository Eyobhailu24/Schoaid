import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { requireLocale } from '@/i18n/locale';
import { siteMessages } from '@/i18n/site';
import { policyMessages } from '@/i18n/policies';
import { operatorName, supportEmail, policiesApproved, policyEffectiveDate, refundPolicy } from '@/lib/site';
import { publicMetadata } from '@/lib/seo';

function policyKey(value: string): 'privacy' | 'terms' | 'refunds' {
  if (value !== 'privacy' && value !== 'terms' && value !== 'refunds') notFound();
  return value;
}
export async function generateMetadata({ params }: { params: Promise<{ locale: string; policy: string }> }) {
  const route = await params; const locale = requireLocale(route.locale); const policy = policyKey(route.policy);
  return publicMetadata(locale, `/${policy}`, siteMessages[locale][policy], siteMessages[locale][policy], policiesApproved);
}
export default async function Page({ params }: { params: Promise<{ locale: string; policy: string }> }) {
  const route = await params; const locale = requireLocale(route.locale); const policy = policyKey(route.policy);
  const t = siteMessages[locale]; const copy = policyMessages[locale];
  return <main className="shell py-10 sm:py-14"><div className="mx-auto max-w-3xl">
    <p className="mb-3 text-sm font-medium text-primary">Schoaid</p><h1 className="text-4xl font-semibold tracking-tight">{t[policy]}</h1>
    {!policiesApproved && <Card className="mt-6 gap-2 p-5"><p className="font-medium">{t.draft}</p><p className="text-sm leading-7 text-muted-foreground">{t.draftCopy}</p></Card>}
    <dl className="my-7 grid gap-3 text-sm"><div><dt className="font-medium">{t.operator}</dt><dd className="mt-1 text-muted-foreground">{operatorName || t.operatorPending}</dd></div>
      <div><dt className="font-medium">{t.effective}</dt><dd className="mt-1 text-muted-foreground">{policiesApproved ? new Intl.DateTimeFormat(locale === 'am' ? 'am-ET' : 'en', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${policyEffectiveDate}T00:00:00Z`)) : t.pending}</dd></div></dl>
    <div className="grid gap-7">{copy[policy].map(([title, body]) => <section key={title}><h2 className="text-lg font-semibold">{title}</h2><p className="mt-2 leading-8 text-muted-foreground">{body}</p></section>)}
      {policy === 'refunds' && <section><h2 className="text-lg font-semibold">{copy.policyTitle}</h2><p className="mt-2 leading-8 text-muted-foreground">{refundPolicy === 'unused-7-days' ? copy.unused7 : refundPolicy === 'before-review' ? copy.beforeReview : copy.pending}</p></section>}
    </div>
    <div className="mt-9 flex flex-wrap gap-3"><Button asChild variant="outline"><Link href={`/${locale}/support`}>{t.contact}</Link></Button>{supportEmail && <Button asChild variant="ghost"><a href={`mailto:${supportEmail}`}>{supportEmail}</a></Button>}</div>
  </div></main>;
}
