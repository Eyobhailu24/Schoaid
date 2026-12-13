'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import type { Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import { useQuery } from '@tanstack/react-query';
import { useEffect,useState } from 'react';
import { adminUi } from '../ui-messages';
import type { ListResult } from './resource-list';
export function RecordPicker({ locale, endpoint, name, initial, required = false,emptyLabel,onValueChange }: {
    onValueChange?:(id:string)=>void;
    locale: Locale;
    endpoint: string;
    name: string;
    initial?: {
        id: string;
        label: string;
    };
    required?: boolean;
    emptyLabel?:string;
}) {
    const t = adminUi[locale], actor = useAdminAccount(), [search, setSearch] = useState(''), [query, setQuery] = useState(''), [selected, setSelected] = useState(initial?.id ?? '');
    useEffect(() => { const timeout = setTimeout(() => setQuery(search), 350); return () => clearTimeout(timeout); }, [search]);
    const result = useQuery({ queryKey: ['admin-picker', actor.id, endpoint, query], queryFn: ({ signal }) => api<ListResult>(endpoint + (endpoint.includes('?') ? '&' : '?') + new URLSearchParams({ q: query, pageSize: '20' }), { signal }), staleTime: 15000 });
    const [picked, setPicked] = useState(initial);
    const options = result.data?.items.map(item => ({ id: String(item.id), label: [item.name ?? item.ref ?? item.title ?? item.id, item.email??item.cycle].filter(Boolean).join(' · ') })) ?? [];
    if (picked && !options.some(o => o.id === picked.id))
        options.unshift(picked);
    return <div className="grid gap-2"><Input type="search" aria-label={t.search} placeholder={t.search} value={search} onChange={e => setSearch(e.target.value)}/><FormSelect name={name} value={selected} required={required} onValueChange={id => { setSelected(id); setPicked(options.find(o => o.id === id));onValueChange?.(id); }}><FormSelectOption value="">{emptyLabel??t.unassigned}</FormSelectOption>{options.map(option => <FormSelectOption key={option.id} value={option.id}>{option.label}</FormSelectOption>)}</FormSelect>{result.error && <p role="alert" className="text-sm text-destructive">{result.error.message}</p>}</div>;
}
