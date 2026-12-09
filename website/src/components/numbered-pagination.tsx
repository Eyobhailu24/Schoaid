import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Locale } from '@/i18n/messages';
import { paginationMessages } from '@/i18n/pagination';
import { pageNumbers } from '@/lib/pagination';
import { Button } from './ui/button';
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem } from './ui/pagination';

type Props = { locale: Locale; page: number; pageCount: number; disabled?: boolean } & (
  { href: (page: number) => string; onPageChange?: never } | { href?: never; onPageChange: (page: number) => void }
);

export function NumberedPagination({ locale, page, pageCount, disabled, href, onPageChange }: Props) {
  const t = paginationMessages[locale], format = new Intl.NumberFormat(locale);
  const total = Number.isFinite(pageCount) ? Math.max(1, Math.floor(pageCount)) : 1;
  function control(target: number, label: ReactNode, accessibleLabel: string, direction?: 'prev' | 'next') {
    const active = !direction && target === page, unavailable = disabled || target < 1 || target > total;
    const className = direction
      ? 'min-h-9 gap-1 rounded-md px-2 py-1 text-sm font-medium shadow-none [@media(pointer:coarse)]:min-h-11'
      : 'size-9 min-h-9 rounded-md border border-transparent p-0 text-sm font-medium tabular-nums shadow-none [@media(pointer:coarse)]:size-11';
    const styles = className + (active ? '' : ' text-foreground hover:border-input hover:bg-accent hover:text-accent-foreground');
    // Server-rendered navigation must never attach event handlers, including to disabled controls.
    if (href) {
      if (unavailable) return <Button variant={active ? 'primary' : 'ghost'} className={styles} disabled aria-label={accessibleLabel} aria-current={active ? 'page' : undefined}>{label}</Button>;
      return <Button asChild variant={active ? 'primary' : 'ghost'} className={styles}>
        <Link href={href(target)} prefetch={false} rel={direction} aria-label={accessibleLabel} aria-current={active ? 'page' : undefined}>{label}</Link>
      </Button>;
    }
    return <Button variant={active ? 'primary' : 'ghost'} className={styles} disabled={unavailable} aria-label={accessibleLabel} aria-current={active ? 'page' : undefined} onClick={() => { if(target !== page) onPageChange?.(target); }}>{label}</Button>;
  }
  return <Pagination aria-label={t.navigation} aria-busy={disabled || undefined}>
    <PaginationContent className="grid grid-cols-2 gap-x-2 gap-y-1 sm:flex sm:gap-1">
      <PaginationItem className="order-2 justify-self-start sm:order-1">{control(page - 1, <><ChevronLeft size={15} aria-hidden="true"/><span>{t.previous}</span></>, t.previous, 'prev')}</PaginationItem>
      <PaginationItem className="order-1 col-span-2 justify-self-center sm:order-2">
        <PaginationContent>{pageNumbers(page, total).map(entry => <PaginationItem key={entry}>
          {typeof entry === 'string' ? <PaginationEllipsis label={t.more}/> : control(entry, format.format(entry), `${t.page} ${format.format(entry)}`)}
        </PaginationItem>)}</PaginationContent>
      </PaginationItem>
      <PaginationItem className="order-3 justify-self-end">{control(page + 1, <><span>{t.next}</span><ChevronRight size={15} aria-hidden="true"/></>, t.next, 'next')}</PaginationItem>
    </PaginationContent>
  </Pagination>;
}
