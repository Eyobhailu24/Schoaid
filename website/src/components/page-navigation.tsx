import type { Locale } from '@/i18n/messages';
import { paginationMessages } from '@/i18n/pagination';
import type { Page } from '@/lib/api/pagination';
import { NumberedPagination } from './numbered-pagination';

export function PageNavigation({ data, locale, path, query = '', anchor = '' }: { data: Pick<Page<unknown>, 'total' | 'page' | 'pageSize'>; locale: Locale; path: string; query?: string; anchor?: string }) {
  const t = paginationMessages[locale], format = new Intl.NumberFormat(locale);
  function href(page: number) { const params = new URLSearchParams(query); params.set('page',String(page)); return path+'?'+params+anchor; }
  return <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
    <p className="text-sm text-muted-foreground" role="status">{t.page} {format.format(data.page)} {t.of} {format.format(Math.max(1,Math.ceil(data.total/data.pageSize)))}</p>
    <NumberedPagination locale={locale} page={data.page} pageCount={Math.ceil(data.total/data.pageSize)} href={href}/>
  </div>;
}
