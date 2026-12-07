'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs,TabsList,TabsTrigger } from '@/components/ui/tabs';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { downloadPrivate } from '@/lib/api/upload';
import { price } from '@/features/billing/types';
import type { Review } from '@/features/reviews/types';
import { portal } from '@/i18n/portal';
import type { Locale } from '@/i18n/messages';

export type PaymentClaim={id:string;orderId:string;submittedRef:string|null;fileId:string|null;status:string;
 reason:string|null;fields:Record<string,unknown>|null;ref:string;amount:string;currency:string;customer:string;createdAt:string};

function useQueue<T>(path:string,initial:T) {
 const {data,refetch}=useQuery({queryKey:[path],queryFn:()=>api<T>(path),initialData:initial});
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState<{text:string;error:boolean}>();
 async function act(action:()=>Promise<unknown>,updated?:string) {
   if (busy) return; setBusy(true);setNotice(undefined);
   try {await action(); if (updated) {await refetch();setNotice({text:updated,error:false});}}
   catch(e) {setNotice({text:e instanceof Error?e.message:String(e),error:true});} finally {setBusy(false);}
 }
 return {data:data??initial,busy,notice,act};
}

export function PaymentQueue({locale,initial,decide}:{locale:Locale;initial:PaymentClaim[];decide:boolean}) {
 const p=portal[locale]; const am=locale==='am';
 const {data,busy,notice,act}=useQueue('/admin/payments',initial);
 const [tab,setTab]=useState('review'),[selected,setSelected]=useState<string>();
 const filtered=data.filter(item=>tab==='review'?['auto_check','submitted','needs_review'].includes(item.status):
   tab==='waiting'?item.status==='needs_new_proof':['approved','rejected'].includes(item.status));
 const chosen=filtered.find(item=>item.id===selected)??filtered[0];
 const receipt=useQuery({queryKey:['proof-preview',chosen?.id],enabled:!!chosen?.fileId,
   queryFn:()=>api<{url:string}>(`/admin/payments/${chosen!.id}/receipt`),staleTime:45000});
 return <div className="grid gap-3">
   {notice && <p role={notice.error?'alert':'status'} className={notice.error?'text-destructive':'text-brand'}>{notice.text}</p>}
   {!data.length && <Card asChild><p className="panel hint">{p.empty}</p></Card>}
   <Tabs value={tab} onValueChange={value=>{setTab(value);setSelected(undefined);}}><TabsList className="h-auto flex-wrap">
     <TabsTrigger value="review">{am?'ግምገማ የሚፈልጉ':'Needs review'}</TabsTrigger><TabsTrigger value="waiting">{am?'አዲስ ማስረጃ በመጠበቅ ላይ':'Awaiting new proof'}</TabsTrigger>
     <TabsTrigger value="resolved">{am?'የተወሰኑ':'Resolved'}</TabsTrigger>
   </TabsList></Tabs>
   <div className="grid gap-4 xl:grid-cols-[290px_1fr]"><Card className="h-fit gap-1 p-3">
     {!filtered.length&&<p className="hint p-3">{p.empty}</p>}
     {filtered.map(item=><Button key={item.id} variant={chosen?.id===item.id?'outline':'ghost'} className="h-auto justify-start whitespace-normal text-left"
       onClick={()=>setSelected(item.id)}><span><strong className="block">{item.customer}</strong><span className="hint">{price(Number(item.amount),item.currency,locale)} · {item.status.replaceAll('_',' ')}</span></span></Button>)}
   </Card><div>
   {(chosen?[chosen]:[]).map(item=><Card asChild key={item.id}><article className="panel grid gap-2" key={item.id}>
     <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold">{item.customer} · {price(Number(item.amount),item.currency,locale)}</h2><span className="hint">{item.status.replaceAll('_',' ')}</span></div>
     <p className="hint break-all">{p.order} {item.ref}{item.submittedRef && ` · ${p.reference} ${item.submittedRef}`}</p>
     {receipt.data&&<img src={receipt.data.url} alt={am?'የክፍያ ደረሰኝ':'Submitted payment receipt'} referrerPolicy="no-referrer" className="max-h-[32rem] w-full rounded-xl bg-secondary object-contain"/>}
     {item.reason && <p className="body-copy">{item.reason}</p>}
     {item.fields && <dl className="grid gap-1 rounded-xl bg-secondary p-3 text-sm sm:grid-cols-2">
       {([['reference',p.reference],['amount',am?'መጠን':'Amount'],['recipient',p.recipient],['time',am?'ጊዜ':'Time']] as const)
         .filter(([key])=>typeof item.fields?.[key]==='string').map(([key,label])=><div key={key}><dt className="hint">{label}</dt><dd>{String(item.fields?.[key])}</dd></div>)}
     </dl>}
     {item.fileId && <Button variant="outline" className="w-fit" type="button" disabled={busy}
        onClick={()=>void act(()=>downloadPrivate(`/admin/payments/${item.id}/receipt`))}>{p.receipt}</Button>}
     {decide && ['auto_check','submitted','needs_review'].includes(item.status) && <details className="mt-2 rounded-xl border border-transparent p-3">
       <summary className="cursor-pointer font-medium">{am?'ክፍያውን ይገምግሙ':'Review payment'}</summary>
       <PaymentDecision item={item} locale={locale} busy={busy} onDecision={input=>void act(
         ()=>api(`/admin/payments/${item.id}/decision`,{method:'POST',body:JSON.stringify(input)}),p.saved)}/>
     </details>}
   </article></Card>)}
   </div></div>
 </div>;
}

function PaymentDecision({item,locale,busy,onDecision}:{item:PaymentClaim;locale:Locale;busy:boolean;onDecision:(input:unknown)=>void}) {
 const p=portal[locale],am=locale==='am';
 const [decision,setDecision]=useState('request_new_proof');
 return <form className="mt-3 grid gap-3" onSubmit={event=>{
   event.preventDefault(); const data=new FormData(event.currentTarget);
   const evidence=decision==='approve'?{reference:String(data.get('reference')),amount:Math.round(Number(data.get('amount'))*100),
     paidAt:new Date(String(data.get('paidAt'))).toISOString(),evidence:String(data.get('evidence'))}:undefined;
   onDecision({decision,note:String(data.get('note')),evidence});
 }}>
   <Label className="label">{am?'ውሳኔ':'Decision'}<NativeSelect className="field" value={decision} onChange={event=>setDecision(event.target.value)}>
    <NativeSelectOption value="request_new_proof">{am?'አዲስ ደረሰኝ ጠይቅ':'Request another receipt'}</NativeSelectOption>
    <NativeSelectOption value="reject">{am?'ውድቅ አድርግ':'Reject'}</NativeSelectOption><NativeSelectOption value="approve">{am?'አጽድቅ':'Approve'}</NativeSelectOption></NativeSelect></Label>
   {decision==='approve' && <fieldset className="grid gap-3 rounded-xl border border-transparent p-3 sm:grid-cols-2">
    <legend className="font-medium">{am?'የነጋዴ መዝገብ':'Merchant statement'}</legend>
    <Label className="label">{p.reference}<Input name="reference" className="field" required defaultValue={item.submittedRef??''} minLength={5} maxLength={80}/></Label>
    <Label className="label">{am?'በብር':'Amount in ETB'}<Input name="amount" className="field" required type="number" min="0.01" step="0.01" defaultValue={Number(item.amount)/100}/></Label>
    <Label className="label">{am?'የክፍያ ጊዜ':'Payment time (local)'}<Input name="paidAt" className="field" required type="datetime-local"/></Label>
    <Label className="label">{am?'የመዝገብ ማጣቀሻ':'Statement reference'}<Input name="evidence" className="field" required minLength={4} maxLength={180}/></Label>
   </fieldset>}
   <Label className="label">{p.note}<Textarea name="note" className="field" required minLength={3} maxLength={800} rows={2}/></Label>
   <Button className="w-fit" disabled={busy}>{p.submit}</Button>
 </form>;
}

export function StaffReviews({locale,initial,files,respond}:{locale:Locale;initial:Review[];files:boolean;respond:boolean}) {
 const p=portal[locale]; const am=locale==='am';
 const {data,busy,notice,act}=useQueue('/admin/reviews',initial);
 return <div className="grid gap-3">
   {notice && <p role={notice.error?'alert':'status'} className={notice.error?'text-destructive':'text-brand'}>{notice.text}</p>}
   {!data.length && <Card asChild><p className="panel hint">{p.empty}</p></Card>}
   {data.map(item=><Card asChild key={item.id}><article className="panel grid gap-2" key={item.id}>
     <div className="flex justify-between gap-3"><h2 className="font-semibold">{item.student} · {item.kind==='document'?p.document:p.essay}</h2><span className="hint">{item.status.replaceAll('_',' ')}</span></div>
     {item.notes && <p className="body-copy">{item.notes}</p>}
     {item.feedback && <p className="whitespace-pre-wrap rounded-xl bg-secondary p-3">{item.feedback}</p>}
     <div className="flex flex-wrap gap-2">
       {files && item.fileId && <Button variant="outline" type="button" disabled={busy} onClick={()=>void act(()=>downloadPrivate(`/admin/reviews/${item.id}/file`))}>{p.file}</Button>}
       {respond && item.status==='submitted' && <Button variant="outline" type="button" disabled={busy} onClick={()=>void act(
         ()=>api(`/admin/reviews/${item.id}/respond`,{method:'POST',body:'{}'}),p.saved)}>{am?'ግምገማ ጀምር':'Claim review'}</Button>}
     </div>
     {respond && item.status!=='completed' && <form className="grid gap-2" onSubmit={event=>{
       event.preventDefault(); const data=new FormData(event.currentTarget);
       void act(()=>api(`/admin/reviews/${item.id}/respond`,{method:'POST',body:JSON.stringify({feedback:data.get('feedback')})}),p.saved);
     }}>
       <Label className="label">{p.feedback}<Textarea required minLength={6} maxLength={5000} rows={3} name="feedback" className="field"/></Label>
       <Button className="w-fit" disabled={busy}>{p.submit}</Button>
     </form>}
   </article></Card>)}
 </div>;
}
