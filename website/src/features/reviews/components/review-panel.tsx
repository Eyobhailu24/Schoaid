'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { downloadPrivate,uploadPrivate } from '@/lib/api/upload';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import type { Review } from '../types';

export function ReviewPanel({locale,initial,active}:{locale:Locale;initial:Review[];active:boolean}) {
 const p=portal[locale];
 const {data,refetch}=useQuery({queryKey:['review-requests'],queryFn:()=>api<Review[]>('/review-requests'),initialData:initial});
 const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 return <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
   {active?<Card asChild><form className="panel grid content-start gap-4" onSubmit={async event=>{
    event.preventDefault(); const form=event.currentTarget; const data=new FormData(form); const file=data.get('file');
    if (!(file instanceof File) || !file.size || busy) return;
    setBusy(true);setError('');
    try {
      const {id}=await uploadPrivate(file,'premium_review');
      await api('/review-requests',{method:'POST',body:JSON.stringify({fileId:id,kind:data.get('kind'),notes:String(data.get('notes'))})});
      form.reset();await refetch();
    } catch(e) {setError(e instanceof Error?e.message:p.unavailable);} finally {setBusy(false);}
   }}>
    <h2 className="text-xl font-semibold">{p.requestReview}</h2>
    <Label className="label">{p.reviews}<NativeSelect name="kind" className="field"><NativeSelectOption value="document">{p.document}</NativeSelectOption><NativeSelectOption value="essay">{p.essay}</NativeSelectOption></NativeSelect></Label>
    <Label className="label">{p.note}<Textarea name="notes" maxLength={1500} placeholder={p.reviewHint} className="field" rows={3}/></Label>
    <Label className="label">{p.addFile}<Input className="field" name="file" type="file" accept="image/jpeg,image/png,application/pdf" required/></Label>
    <Button type="submit" disabled={busy}>{p.submit}</Button>
   </form></Card>:<Card asChild><section className="panel h-fit"><h2 className="text-xl font-semibold">{p.premium}</h2><p className="body-copy mt-2 mb-4">{p.premiumCopy}</p>
    <Button asChild><Link href={`/${locale}/pricing`}>{p.premium}</Link></Button></section></Card>}
   <section className="grid content-start gap-3">
     {error && <p className="text-destructive" role="alert">{error}</p>}
     {data.length===0 && <Card asChild><p className="panel hint">{p.empty}</p></Card>}
     {data.map(item=><Card asChild key={item.id}><article className="panel grid gap-2" key={item.id}><div className="flex items-center gap-2"><FileText size={18} className="text-brand"/>
       <h2 className="font-semibold">{item.kind==='document'?p.document:p.essay}</h2><span className="ml-auto hint">{item.status.replaceAll('_',' ')}</span>
     </div>
     {item.notes && <p className="body-copy">{item.notes}</p>}
     {item.feedback && <div className="rounded-xl bg-secondary p-3"><h3 className="font-semibold">{p.feedback}</h3><p className="whitespace-pre-wrap text-sm">{item.feedback}</p></div>}
     {item.fileId && <Button className="w-fit" variant="ghost" onClick={()=>void downloadPrivate(`/review-requests/${item.id}/file`).catch(e=>setError(e.message))}>{p.file}</Button>}
     </article></Card>)}
   </section>
 </div>;
}
