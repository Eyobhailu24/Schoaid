'use client';

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Plus } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { messages, type Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import type { Account } from '@/lib/api/types';
import { adminMessages } from '../messages';
import type { DraftInput, EditorialItem } from '../types';
import { DraftForm } from './draft-form';

export function CatalogEditor({ actor, locale, initial }: { actor: Account; locale: Locale; initial: EditorialItem[] }) {
  const m = adminMessages[locale];
  const ui = messages[locale];
  const [edit, setEdit] = useState<EditorialItem | 'new' | null>(null);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const client = useQueryClient();
  const key = ['editorial', actor.id];
  const data = useQuery({ queryKey: key, initialData: initial, queryFn: ({ signal }) => api<EditorialItem[]>('/admin/scholarships', { signal }) });
  const archive=useMutation({mutationFn:(id:string)=>api(`/admin/scholarships/${id}/archive`,{method:'POST'}),
    onSuccess:()=>client.invalidateQueries({queryKey:key})});
  const deadline = useMutation({
    mutationFn:({id,date,url}:{id:string;date:string;url:string})=>api(`/admin/scholarships/${id}/deadline`,{method:'PUT',body:JSON.stringify({date,url,verified:true})}),
    onSuccess:()=>client.invalidateQueries({queryKey:key}),
  });
  const change = useMutation({
    mutationFn: (operation: { draft: DraftInput; id?: string } | { publish: string }) => 'publish' in operation
      ? api(`/admin/scholarships/${operation.publish}/publish`, { method: 'POST', body: '{"verified":true}' })
      : api(`/admin/scholarships${operation.id ? `/${operation.id}` : ''}`, {
        method: operation.id ? 'PUT' : 'POST', body: JSON.stringify(operation.draft),
      }),
    onSuccess: async (_, operation) => {
      if ('draft' in operation) setEdit(null);
      await client.invalidateQueries({ queryKey: key });
    },
  });
  return <section className="grid gap-4">
    {actor.edit && <Button className="justify-self-start" onClick={() => { change.reset(); setEdit('new'); }}><Plus size={16} />{m.newDraft}</Button>}
    {change.isError && <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-2 text-sm text-destructive">{locale === 'en' ? change.error.message : ui.genericError}</p>}
    {edit && <DraftForm key={edit === 'new' ? edit : edit.id} locale={locale} item={edit === 'new' ? undefined : edit}
      busy={change.isPending} onSave={(draft) => change.mutate({ draft, id: edit === 'new' ? undefined : edit.id })} onClose={() => setEdit(null)} />}
    {data.data.length === 0 && <Card asChild><p className="panel text-muted-foreground">{m.none}</p></Card>}
    {data.data.map((item) => <Card asChild key={item.id}><article key={item.id} className="panel grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold">{item.translations[locale]?.title || item.translations.en.title}</h2>
          <p className="hint">{item.providerName} · {item.cycle}</p></div>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">{m[item.state]}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <a className="inline-flex items-center gap-1 text-brand underline" href={item.officialUrl} rel="noopener noreferrer" target="_blank">{ui.source}<ArrowUpRight size={15} /></a>
        {item.state === 'published' && <Link className="text-brand underline" href={`/${locale}/scholarships/${item.id}`}>{ui.scholarships}</Link>}
        {item.state !== 'archived' && actor.edit && <Button variant="outline" onClick={() => { change.reset(); setEdit(item.pending?{...item,...item.pending,translations:{en:item.pending.en,am:item.pending.am}}:item); window.scrollTo({ top: 0 }); }}>{m.edit}</Button>}
      </div>
      {item.pending&&<p className="hint">{locale==='am'?'ለማጽደቅ የሚጠብቅ ለውጥ አለ።':'A proposed revision is awaiting approval.'}</p>}
      {item.state!=='archived'&&actor.publish&&<Button variant="ghost" className="w-fit" disabled={archive.isPending} onClick={()=>archive.mutate(item.id)}>{m.archived}</Button>}
      {archive.isError&&archive.variables===item.id&&<p className="text-destructive" role="alert">{archive.error.message}</p>}
      {item.state==='published' && actor.publish && <details className="rounded-xl border border-transparent p-3">
        <summary className="cursor-pointer text-sm font-medium">{locale==='am'?'መዝጊያ ቀን አዘምን':'Update deadline'}</summary>
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={event=>{
          event.preventDefault();const data=new FormData(event.currentTarget);
          deadline.mutate({id:item.id,date:String(data.get('date')),url:String(data.get('url'))});
        }}>
          <Label className="label">{ui.deadline}<Input name="date" className="field" type="date" required defaultValue={item.deadline}/></Label>
          <Label className="label">{ui.source}<Input name="url" className="field" type="url" required defaultValue={item.officialUrl}/></Label>
          <Label className="flex items-center gap-2 text-sm"><Checkbox required className="accent-brand"/>{m.verify}</Label>
          <Button disabled={deadline.isPending}>{m.publish}</Button>
          {deadline.isError && deadline.variables?.id===item.id && <p role="alert" className="text-sm text-destructive">{deadline.error.message}</p>}
          {deadline.isSuccess && deadline.variables?.id===item.id && <p role="status" className="text-sm text-brand">{m.published}</p>}
        </form>
      </details>}
      {(item.state === 'draft'||item.pending) && actor.publish && <div className="flex flex-wrap items-center gap-3 border-t border-transparent pt-3">
        <Label className="flex items-center gap-2 text-sm">
          <Checkbox className="accent-brand" checked={confirmed.includes(item.id)}
            onCheckedChange={(e) => setConfirmed((previous) => (e === true) ? [...previous, item.id] : previous.filter((id) => id !== item.id))} />
          {m.verify}
        </Label>
        <Button disabled={!confirmed.includes(item.id) || change.isPending} onClick={() => change.mutate({ publish: item.id })}>{m.publish}</Button>
      </div>}
    </article></Card>)}
  </section>;
}
