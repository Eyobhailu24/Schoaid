'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table,TableBody,TableCell,TableHead,TableHeader,TableRow } from '@/components/ui/table';
import { price } from '@/features/billing/types';
import type { Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import { keepPreviousData,useQuery } from '@tanstack/react-query';
import { Plus,Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname,useRouter,useSearchParams } from 'next/navigation';
import { useEffect,useState } from 'react';
import { adminUi } from '../ui-messages';
export type ListRecord = {
    id: string;
    [key: string]: unknown;
};
export type ListResult = {
    items: ListRecord[];
    total: number;
    page: number;
    pageSize: number;
};
export type ListColumn = {
    key: string;
    label: string;
    date?: boolean;
    sortable?: boolean;
};
export function ResourceList({ locale, title, endpoint, columns, basePath, create = false, initial, initialQuery = '', statuses = [], description, detailQuery = '', itemQuery,valueLabels }: {
    valueLabels?: Record<string,string>;
    locale: Locale;
    title: string;
    endpoint: string;
    columns: ListColumn[];
    basePath?: string;
    create?: boolean;
    initial?: ListResult;
    initialQuery?: string;
    statuses?: {
        value: string;
        label: string;
    }[];
    description?: string;
    detailQuery?: string;
    itemQuery?: string;
}) {
    const t = adminUi[locale], actor = useAdminAccount(), router = useRouter(), pathname = usePathname(), params = useSearchParams();
    const normalized = new URLSearchParams(params);
    normalized.sort();
    const query = normalized.toString(), seed = new URLSearchParams(initialQuery);
    seed.sort();
    const [search, setSearch] = useState(params.get('q') ?? '');
    useEffect(() => setSearch(params.get('q') ?? ''), [params]);
    function update(values: Record<string, string>) { const next = new URLSearchParams(params); for (const [key, value] of Object.entries(values)) {
        if (value)
            next.set(key, value);
        else
            next.delete(key);
    } router.replace(pathname + (next.size ? '?' + next : ''), { scroll: false }); }
    useEffect(() => { if (search === (params.get('q') ?? ''))
        return; const timer = setTimeout(() => update({ q: search, page: '1' }), 350); return () => clearTimeout(timer); }, [search, params]); // URL owns list state, including browser history.
    const data = useQuery({
        queryKey: ['admin-list', actor.id, endpoint, query], queryFn: ({ signal }) => api<ListResult>(endpoint + (endpoint.includes('?') ? '&' : '?') + query, { signal }), initialData: query === seed.toString() ? initial : undefined, placeholderData: keepPreviousData, staleTime: 15000
    });
    const sorts = columns.filter(c => c.sortable !== false), sort = params.get('sort') ?? sorts[0]?.key ?? 'name';
    const formatter = new Intl.DateTimeFormat(locale === 'am' ? 'am-ET' : 'en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });
    function value(row: ListRecord, column: ListColumn) { const v = row[column.key]; if(typeof v==='string'&&['kind','state','status'].includes(column.key)&&valueLabels?.[v])return valueLabels[v]; if (v == null)
        return '—'; if (column.date) {
        const date = new Date(String(v));
        return Number.isNaN(date.getTime()) ? '—' : formatter.format(date) + ' UTC';
    } if (column.key === 'amount' && typeof row.currency === 'string')
        return price(Number(v), row.currency, locale); if (['status', 'state'].includes(column.key) && typeof v === 'string')
        return t[v as keyof typeof t] ?? v.replaceAll('_', ' '); if (typeof v === 'boolean')
        return v ? t.enabled : t.suspended; if (Array.isArray(v))
        return v.join(' · ') || '—'; return String(v); }
    return <section className="grid gap-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold tracking-tight">{title}</h1>{description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}</div>{create && basePath && <Button asChild><Link href={basePath + '/new' + detailQuery}><Plus size={16}/>{t.add}</Link></Button>}</div>
  <Card className="gap-4 p-4">
   <div className="flex flex-wrap items-end gap-3">
    <Label className="grid min-w-44 flex-1 gap-2">{t.search}<div className="relative"><Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-muted-foreground"/><Input className="pl-9" type="search" value={search} onChange={e => setSearch(e.target.value)}/></div></Label>
    <Label className="grid min-w-40 gap-2">{t.sort}<FormSelect value={sort} onValueChange={v => update({ sort: v, page: '1' })}>{sorts.map(c => <FormSelectOption value={c.key} key={c.key}>{c.label}</FormSelectOption>)}</FormSelect></Label>
    <Label className="grid min-w-36 gap-2">{t.sort}<FormSelect value={params.get('direction') ?? 'asc'} onValueChange={v => update({ direction: v, page: '1' })}><FormSelectOption value="asc">{t.ascending}</FormSelectOption><FormSelectOption value="desc">{t.descending}</FormSelectOption></FormSelect></Label>
    {!!statuses.length && <Label className="grid min-w-36 gap-2">{t.status}<FormSelect value={params.get('status') ?? ''} onValueChange={v => update({ status: v, page: '1' })}><FormSelectOption value="">{t.all}</FormSelectOption>{statuses.map(s => <FormSelectOption key={s.value} value={s.value}>{s.label}</FormSelectOption>)}</FormSelect></Label>}
   </div>
   {data.error && <p role="alert" className="text-destructive">{data.error.message}</p>}
   <div aria-busy={data.isFetching}><Table><TableHeader><TableRow>{columns.map(c => <TableHead key={c.key}>{c.label}</TableHead>)}</TableRow></TableHeader><TableBody>
    {data.data?.items.map(row => <TableRow key={row.id}>{columns.map((c, i) => <TableCell key={c.key}>{i === 0 && basePath ? <Link className="rounded font-medium text-primary underline-offset-4 hover:underline" href={itemQuery ? basePath + '?' + new URLSearchParams({ [itemQuery]: String(row.id) }) : basePath + '/' + encodeURIComponent(row.id) + detailQuery}>{value(row, c)}</Link> : value(row, c)}</TableCell>)}</TableRow>)}
   </TableBody></Table>{!data.data?.items.length && <p className="p-6 text-center text-muted-foreground" role="status">{data.isPending ? t.loading : t.empty}</p>}</div>
   {data.data && <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground" role="status">{new Intl.NumberFormat(locale).format(data.data.total)} {t.results}</span><div className="flex gap-2"><Button variant="outline" disabled={data.data.page <= 1 || data.isFetching} onClick={() => update({ page: String(data.data!.page - 1) })}>{t.previous}</Button><Button variant="outline" disabled={data.data.page * data.data.pageSize >= data.data.total || data.isFetching} onClick={() => update({ page: String(data.data!.page + 1) })}>{t.next}</Button></div></div>}
  </Card>
 </section>;
}
