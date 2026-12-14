'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Compass, Globe2, Mail } from 'lucide-react';
import type { Locale } from '@/i18n/messages';
import { downloadMessages } from '@/i18n/downloads';
import { siteMessages } from '@/i18n/site';
import { Logo } from './logo';
import { Button } from './ui/button';
import { Card } from './ui/card';

export function SiteFooter({ locale, email, year }: { locale: Locale; email: string; year: string }) {
  const pathname = usePathname();
  if (pathname.startsWith(`/${locale}/admin`)) return null;
  const t = siteMessages[locale];
  const groups = [
    { title: t.explore, links: [[t.scholarships, '#scholarships'], [t.guides, '/guides'], [t.premium, '/pricing'],[downloadMessages[locale].nav,'/download']] },
    { title: t.workspace, links: [[t.dashboard, '/dashboard'], [t.saved, '/saved'], [t.applications, '/applications']] },
    { title: t.support, links: [[t.help, '/help'], [t.contact, '/support'], [t.refunds, '/refunds']] },
  ];
  return <footer className="schoaid-footer mt-20 overflow-hidden">
    <div className="shell relative pt-10 sm:pt-14">
      <Card className="footer-invitation relative overflow-hidden rounded-3xl px-6 py-8 sm:px-10 sm:py-10">
        <div className="footer-orbit" aria-hidden="true"><Globe2 strokeWidth={.55}/></div>
        <div className="relative flex flex-wrap items-center justify-between gap-7">
          <div className="max-w-2xl"><p className="mb-3 text-sm font-medium text-accent-foreground">{t.eyebrow}</p>
            <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{t.tagline}</h2></div>
          <Button asChild className="min-h-12 gap-3 px-6"><Link href={`/${locale}#scholarships`}>{t.cta}<ArrowUpRight size={18}/></Link></Button>
        </div>
      </Card>
      <div className="grid gap-10 py-12 lg:grid-cols-[1.3fr_2fr] lg:gap-20">
        <div className="max-w-sm"><Link href={`/${locale}`} aria-label="Schoaid"><Logo/></Link>
          <p className="mt-5 text-sm leading-7 text-muted-foreground">{t.description}</p>
          {email && <a href={`mailto:${email}`} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium hover:text-primary"><Mail size={16}/>{email}</a>}
          <p className="mt-5 flex items-start gap-2 text-xs leading-6 text-muted-foreground"><Compass size={16} className="mt-1 shrink-0"/>{t.independent}</p>
        </div>
        <nav aria-label={t.footer} className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          {groups.map(group => <div key={group.title}><h3 className="mb-3 text-sm font-semibold">{group.title}</h3>
            <ul className="grid gap-1">{group.links.map(([label, path]) => <li key={path}><Link href={`/${locale}${path}`} className="footer-link inline-flex min-h-11 items-center text-sm text-muted-foreground">{label}</Link></li>)}</ul>
          </div>)}
        </nav>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-input/40 py-6 text-xs text-muted-foreground">
        <p>© {year} Schoaid. {t.rights}</p>
        <div className="flex flex-wrap gap-5"><Link className="footer-link py-2" href={`/${locale}/privacy`}>{t.privacy}</Link><Link className="footer-link py-2" href={`/${locale}/terms`}>{t.terms}</Link><Link className="footer-link py-2" href={`/${locale}/support`}>{t.contact}</Link></div>
      </div>
      <div aria-hidden="true" className="footer-wordmark select-none text-center font-semibold leading-[.82] tracking-[-.075em]">Schoaid<span className="text-primary">↗</span></div>
    </div>
  </footer>;
}
