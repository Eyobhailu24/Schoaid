import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import Link from 'next/link';
import { ArrowRight, CalendarDays, Globe2 } from 'lucide-react';
import { messages, type Locale } from '@/i18n/messages';
import type { Listing } from '@/lib/api/types';

export function dateLabel(date: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', calendar: 'gregory', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}

export function countryLabel(country: string, locale: Locale) {
  return new Intl.DisplayNames([locale], { type: 'region' }).of(country) ?? country;
}

export function Status({ listing, locale }: { listing: Listing; locale: Locale }) {
  const colors = { open: 'bg-sky-500/10 text-sky-700 dark:text-sky-300', upcoming: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    closed: 'bg-secondary text-muted-foreground', 'check-source': 'bg-amber-500/10 text-amber-800 dark:text-amber-300' };
  return <Badge variant="secondary" className={`rounded-full px-2.5 py-1 text-xs font-semibold ${colors[listing.status]}`}>{messages[locale][listing.status]}</Badge>;
}

export function ListingCard({ listing, locale }: { listing: Listing; locale: Locale }) {
  const m = messages[locale];
  return <Card asChild><article className="panel lift group relative grid gap-3 hover:shadow-lg">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
        <Globe2 size={16} aria-hidden />{countryLabel(listing.country, locale)}
      </span>
      <Status listing={listing} locale={locale} />
    </div>
    <div>
      <h3 className="text-xl font-semibold leading-snug" lang={listing.locale}>
        <Link href={`/${locale}/scholarships/${listing.id}`} className="after:absolute after:inset-0 after:rounded-2xl group-hover:text-brand">{listing.title}</Link>
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">{listing.providerName}</p>
    </div>
    <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground" lang={listing.locale}>{listing.summary}</p>
    <p className="text-sm font-medium">{m[listing.funding]} · {listing.degrees.map((degree) => m[degree]).join(' / ')}</p>
    <div className="flex items-center justify-between border-t border-transparent pt-3 text-sm text-muted-foreground">
      <span className="flex items-center gap-1.5"><CalendarDays size={15} aria-hidden />{listing.deadline ? dateLabel(listing.deadline, locale) : m.noDeadline}</span>
      <ArrowRight size={17} aria-hidden className="text-brand" />
    </div>
  </article></Card>;
}
