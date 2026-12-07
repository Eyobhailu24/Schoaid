'use client';
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import type { EditorialItem } from '../types';
import { DraftForm } from './draft-form';

type Candidate={id:string;title:string;url:string;evidence:string;source:string;status:string;cycleId:string|null;proposed?:{current:Record<string,unknown>|null;extracted:Record<string,unknown>}};
export type Discovery={candidates:Candidate[];sources:{id:string;label:string;url:string;enabled:boolean;error:string|null}[];
 runs:{startedAt:string;status:string;checked:number;errors:number}[]};
export function DiscoveryEditor({initial,locale,edit,publish}:{initial:Discovery;locale:Locale;edit:boolean;publish:boolean}) {
 const p=portal[locale]; const am=locale==='am';
 const {data,refetch}=useQuery({queryKey:['discovery'],queryFn:()=>api<Discovery>('/admin/discovery'),initialData:initial});
 const [selected,setSelected]=useState<Candidate>();
 const editorial=useQuery({queryKey:['discovery-editorial',selected?.cycleId],enabled:!!selected?.cycleId,
  queryFn:()=>api<EditorialItem[]>('/admin/scholarships')});
 const original=editorial.data?.find(item=>item.id===selected?.cycleId);
 const extracted=selected?.proposed?.extracted;
 const proposal=original?{...original,
   deadline:typeof extracted?.deadline==='string'?extracted.deadline:original.deadline,
   opensOn:typeof extracted?.opensOn==='string'?extracted.opensOn:original.opensOn,
   translations:{...original.translations,en:{...original.translations.en,
     fundingDetails:typeof extracted?.fundingDetails==='string'?extracted.fundingDetails:original.translations.en.fundingDetails,
     eligibility:typeof extracted?.eligibility==='string'?extracted.eligibility:original.translations.en.eligibility,
   }},
 }:undefined;const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 async function send(path:string,method:string,body:unknown) {
   if(busy)return;setBusy(true);setError('');
   try {await api(path,{method,body:JSON.stringify(body)});setSelected(undefined);await refetch();}
   catch(e){setError(e instanceof Error?e.message:p.unavailable);}finally{setBusy(false);}
 }
 return <div className="grid gap-3">
   {error && <p role="alert" className="text-destructive">{error}</p>}
   {selected && <DraftForm locale={locale} item={proposal} prefill={{title:selected.title,officialUrl:selected.url}} busy={busy}
     onSave={draft=>void send(`/admin/discovery/${selected.id}/decision`,'POST',{draft})} onClose={()=>setSelected(undefined)}/>}
   <Card asChild><section className="panel grid gap-3"><h2 className="text-xl font-semibold">{am?'የተገኙ ዕድሎች':'Discovered opportunities'}</h2>
     {!data.candidates.length && <p className="hint">{p.empty}</p>}
     {data.candidates.map(item=><article className="grid gap-1 border-t border-transparent pt-3" key={item.id}>
       <a className="inline-flex items-center gap-2 font-semibold text-brand hover:underline" href={item.url} target="_blank" rel="noreferrer">{item.title}<ArrowUpRight size={15}/></a>
       {item.proposed?.extracted&&<div className="grid gap-2 rounded-xl bg-secondary/50 p-3 text-sm">
         {Object.entries(item.proposed.extracted).filter(([,value])=>value!==null).map(([key,value])=><div className="grid gap-2 sm:grid-cols-[130px_1fr_1fr]" key={key}>
          <strong className="font-medium">{key}</strong><span className="text-muted-foreground">{String(item.proposed?.current?.[key]??'—')}</span><span>{String(value)}</span>
         </div>)}
       </div>}
       <p className="hint">{item.source} · {item.status}</p>{item.evidence && <p className="line-clamp-2 text-sm text-muted-foreground">{item.evidence}</p>}
       {edit && item.status==='pending' && <div className="mt-1 flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setSelected(item)} disabled={busy}>{p.accept}</Button>
         <Button variant="ghost" onClick={()=>void send(`/admin/discovery/${item.id}/decision`,'POST',{})} disabled={busy}>{p.dismiss}</Button></div>}
     </article>)}
   </section></Card>
   <Card asChild><details className="panel"><summary className="cursor-pointer font-semibold">{am?'ምንጮች እና ሳምንታዊ ፍተሻ':'Sources and weekly runs'}</summary>
     {data.runs.map(run=><p className="hint mt-2" key={run.startedAt}>{new Date(run.startedAt).toLocaleString(locale)} · {run.status} · {run.checked}/{run.errors}</p>)}
     <ul className="mt-2 divide-y divide-line">{data.sources.map(source=><li key={source.id} className="flex flex-wrap items-center gap-2 py-2">
       <a className="text-sm font-medium text-brand" href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
       {source.error && <span className="hint">{source.error}</span>}
       {publish && <Button variant="ghost" className="ml-auto" disabled={busy} onClick={()=>void send('/admin/discovery/sources','PUT',{...source,enabled:!source.enabled})}>
         {source.enabled?(am?'አቁም':'Pause'):(am?'አስጀምር':'Enable')}</Button>}
     </li>)}</ul>
     {publish && <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={event=>{
       event.preventDefault();const form=new FormData(event.currentTarget);void send('/admin/discovery/sources','PUT',{label:form.get('label'),url:form.get('url'),enabled:true});
     }}>
      <Input name="label" className="field" required aria-label={p.source} placeholder={p.source}/><Input name="url" className="field" required type="url" aria-label="URL" placeholder="https://"/>
      <Button disabled={busy}>{p.saved}</Button>
     </form>}
   </details></Card>
 </div>;
}
