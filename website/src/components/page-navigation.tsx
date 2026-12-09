import type { Locale } from '@/i18n/messages';
import type { Page } from '@/lib/api/pagination';
import { NumberedPagination } from './numbered-pagination';

export function PageNavigation({ data, locale, path, query = '', anchor = '' }: { data: Pick<Page<unknown>, 'total' | 'page' | 'pageSize'>; locale: Locale; path: string; query?: string; anchor?: string }) {
  function href(page: number) { const params = new URLSearchParams(query); params.set('page',String(page)); return path+'?'+params+anchor; }
  return <div className="mt-5 flex justify-end">
    <NumberedPagination locale={locale} page={data.page} pageCount={Math.ceil(data.total/data.pageSize)} href={href}/>
  </div>;
}
