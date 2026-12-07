import Link from 'next/link';
import { ArrowUpRight, BookOpen, Mail, UserRound, WalletCards } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageIntro } from '@/components/page-intro';
import { requireLocale } from '@/i18n/locale';
import { siteMessages } from '@/i18n/site';
import { supportEmail } from '@/lib/site';
import { publicMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale); const t = siteMessages[locale];
  return publicMetadata(locale, '/support', t.contact, t.supportCopy);
}
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale); const t = siteMessages[locale];
  const options = [[t.helpTitle, t.helpCopy, '/help', BookOpen], [t.accountTitle, t.accountCopy, '/profile', UserRound], [t.paymentTitle, t.paymentCopy, '/billing', WalletCards]] as const;
  return <main className="shell py-10 sm:py-14"><PageIntro title={t.supportTitle} body={t.supportCopy}/>
    <div className="stagger mt-8 grid gap-4 md:grid-cols-3">{options.map(([title, copy, href, Icon]) => <Card key={href} className="lift p-6"><Icon className="text-primary" size={25}/><h2 className="text-lg font-semibold">{title}</h2><p className="text-sm leading-7 text-muted-foreground">{copy}</p><Button asChild variant="outline" className="mt-auto self-start"><Link href={`/${locale}${href}`}>{t.open}<ArrowUpRight size={16}/></Link></Button></Card>)}</div>
    <Card className="mt-6 gap-3 p-7 sm:p-9"><Mail className="text-primary"/><h2 className="text-2xl font-semibold">{t.emailTitle}</h2><p className="max-w-xl text-sm leading-7 text-muted-foreground">{t.emailCopy}</p>
      {supportEmail ? <Button asChild className="self-start"><a href={`mailto:${supportEmail}`}>{supportEmail}<ArrowUpRight size={16}/></a></Button> : <p className="hint">{t.contactPending}</p>}
    </Card>
  </main>;
}
