'use client';
import { PageNavigation } from '@/components/page-navigation';
import type { Page } from '@/lib/api/pagination';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { FormSelect, FormSelectOption } from "@/components/ui/form-select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import Link from 'next/link';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { downloadPrivate,uploadPrivate } from '@/lib/api/upload';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import type { Review } from '../types';

export function ReviewPanel({locale,initial,active,userId}:{locale:Locale;initial:Page<Review>;active:boolean;userId:string}) {
 const p=portal[locale];
 const client=useQueryClient(),router=useRouter();
 const {data}=useQuery({queryKey:['review-requests',userId,initial.page],queryFn:({signal})=>api<Page<Review>>('/review-requests?page='+initial.page,{signal}),initialData:initial,staleTime:15000});
 const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 return <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
   {active?<Card asChild><form className="panel grid content-start gap-4" onSubmit={async event=>{
    event.preventDefault(); const form=event.currentTarget; const data=new FormData(form); const file=data.get('file');
    if (!(file instanceof File) || !file.size || busy) return;
    setBusy(true);setError('');
    try {
      const {id}=await uploadPrivate(file,'premium_review');
      await api('/review-requests',{method:'POST',body:JSON.stringify({fileId:id,kind:data.get('kind'),notes:String(data.get('notes'))})});
      form.reset();await client.invalidateQueries({queryKey:['review-requests',userId]});router.replace(`/${locale}/reviews`);router.refresh();
    } catch(e) {setError(e instanceof Error?e.message:p.unavailable);} finally {setBusy(false);}
   }}>
    <h2 className="text-xl font-semibold">{p.requestReview}</h2>
    <Label className="label">{p.reviews}<FormSelect name="kind" className="field"><FormSelectOption value="document">{p.document}</FormSelectOption><FormSelectOption value="essay">{p.essay}</FormSelectOption></FormSelect></Label>
    <Label className="label">{p.note}<Textarea name="notes" maxLength={1500} placeholder={p.reviewHint} className="field" rows={3}/></Label>
    <Label className="label">{p.addFile}<Input className="field" name="file" type="file" accept="image/jpeg,image/png,application/pdf" required/></Label>
    <Button type="submit" disabled={busy}>{p.submit}</Button>
   </form></Card>:<Card asChild><section className="panel h-fit"><h2 className="text-xl font-semibold">{p.premium}</h2><p className="body-copy mt-2 mb-4">{p.premiumCopy}</p>
    <Button asChild><Link href={`/${locale}/pricing`}>{p.premium}</Link></Button></section></Card>}
   <section className="grid content-start gap-3">
     {error && <p className="text-destructive" role="alert">{error}</p>}
     {data.items.length===0 && <Card asChild><p className="panel hint">{p.empty}</p></Card>}
     {data.items.map(item=><Card asChild key={item.id}><article className="panel grid gap-2" key={item.id}><div className="flex items-center gap-2"><FileText size={18} className="text-brand"/>
       <h2 className="font-semibold">{item.kind==='document'?p.document:p.essay}</h2><span className="ml-auto hint">{item.status.replaceAll('_',' ')}</span>
     </div>
     {item.notes && <p className="body-copy">{item.notes}</p>}
     {item.feedback && <div className="rounded-xl bg-secondary p-3"><h3 className="font-semibold">{p.feedback}</h3><p className="whitespace-pre-wrap text-sm">{item.feedback}</p></div>}
     {item.fileId && <Button className="w-fit" variant="ghost" onClick={()=>void downloadPrivate(`/review-requests/${item.id}/file`).catch(e=>setError(e.message))}>{p.file}</Button>}
     </article></Card>)}
     <PageNavigation data={data} locale={locale} path={`/${locale}/reviews`}/>
   </section>
 </div>;
}
