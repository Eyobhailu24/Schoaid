'use client';
import { workspaceMessages } from '@/i18n/workspace';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { NativeSelect,NativeSelectOption } from '@/components/ui/native-select';
import { api } from '@/lib/api/client';
import { price } from '@/features/billing/types';
import type { Locale } from '@/i18n/messages';

type Regional={code:string;market:string|null;currency:string;provider:'stripe'|'telebirr';amount:string;months:number;providerRef:string|null;active:boolean};
type Settings={reviews:{document:number;essay:number};prices:Regional[]};
type Operations={orders:{id:string;ref:string;amount:string;currency:string}[];
 adjustments:{id:string;kind:string;reference:string;amount:string;currency:string;note:string;customer:string}[];
 reconciliation:{id:string;ref:string;reason:string;status:string}[]};
export function BillingSettings({locale,plans,refunds}:{locale:Locale;plans:boolean;refunds:boolean}){
 const am=locale==='am';const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false),[selected,setSelected]=useState<Regional>();
 const settings=useQuery({queryKey:['billing-settings'],queryFn:()=>api<Settings>('/admin/billing/settings'),enabled:plans});
 const operations=useQuery({queryKey:['billing-operations'],queryFn:()=>api<Operations>('/admin/billing/operations'),enabled:refunds});
 async function send(path:string,value:unknown){
  if(busy)return;setBusy(true);setMessage('');setFailed(false);
  try{await api(path,{method:path.includes('adjustments')||path.includes('reconciliation')?'POST':'PUT',body:JSON.stringify(value)});
   await Promise.all([plans?settings.refetch():null,refunds?operations.refetch():null]);setMessage(workspaceMessages[locale].saved);}
  catch(e){setFailed(true);setMessage(e instanceof Error?e.message:'Try again.');}finally{setBusy(false);}
 }
 return <div className="grid gap-4">
  {message&&<p role={failed?'alert':'status'} className={failed?'text-destructive':'text-primary'}>{message}</p>}
  {plans&&settings.data&&<div className="grid gap-4 xl:grid-cols-2">
   <Card className="h-fit p-6"><h2 className="text-xl font-semibold">{workspaceMessages[locale].reviewsPerAccessPeriod}</h2>
    <form className="grid gap-3" onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void send('/admin/billing/allowances',{document:Number(data.get('document')),essay:Number(data.get('essay'))});}}>
     {(['document','essay'] as const).map(kind=><Label className="label" key={kind}>{kind==='document'?(workspaceMessages[locale].documents):(workspaceMessages[locale].essays)}
      <Input name={kind} type="number" min={0} max={100} defaultValue={settings.data!.reviews[kind]} required/></Label>)}
     <Button disabled={busy}>{workspaceMessages[locale].save}</Button>
    </form>
   </Card>
   <Card className="p-6"><h2 className="text-xl font-semibold">{workspaceMessages[locale].regionalPrices}</h2>
    <div className="flex flex-wrap gap-2">{settings.data.prices.map(item=><Button variant="outline" key={item.code} onClick={()=>setSelected(item)}>{item.code}</Button>)}
     <Button variant="ghost" onClick={()=>setSelected(undefined)}>{workspaceMessages[locale].new}</Button></div>
    <form key={selected?.code??'new'} className="grid gap-3 sm:grid-cols-2" onSubmit={event=>{
     event.preventDefault();const data=new FormData(event.currentTarget);const value=(key:string)=>String(data.get(key)??'').trim();
     void send('/admin/billing/prices',{code:value('code'),market:value('market')||null,currency:value('currency'),provider:value('provider'),
      amount:Number(value('amount')),months:Number(value('months')),providerRef:value('providerRef')||null,active:data.has('active')});
    }}>
     <Label className="label">{workspaceMessages[locale].code}<Input name="code" pattern="[a-z][a-z0-9_-]+" required defaultValue={selected?.code}/></Label>
     <Label className="label">{workspaceMessages[locale].countryCode}<Input name="market" pattern="[A-Z]{2}" placeholder="ET" defaultValue={selected?.market??''}/></Label>
     <Label className="label">{workspaceMessages[locale].currency}<Input name="currency" pattern="[A-Z]{3}" placeholder="USD" required defaultValue={selected?.currency}/></Label>
     <Label className="label">{workspaceMessages[locale].provider}<NativeSelect name="provider" defaultValue={selected?.provider??'stripe'}><NativeSelectOption value="stripe">Stripe</NativeSelectOption><NativeSelectOption value="telebirr">Telebirr</NativeSelectOption></NativeSelect></Label>
     <Label className="label">{workspaceMessages[locale].amountInMinorUnits}<Input name="amount" type="number" min={1} required defaultValue={selected?.amount}/></Label>
     <Label className="label">{workspaceMessages[locale].months}<Input name="months" type="number" min={1} max={24} required defaultValue={selected?.months??1}/></Label>
     <Label className="label">Stripe price ID<Input name="providerRef" placeholder="price_…" defaultValue={selected?.providerRef??''}/></Label>
     <Label className="flex items-center gap-2"><Checkbox name="active" defaultChecked={selected?.active??true}/>{workspaceMessages[locale].active}</Label>
     <Button disabled={busy}>{workspaceMessages[locale].save}</Button>
    </form>
   </Card>
  </div>}
  {refunds&&operations.data&&<>
   <Card className="p-6"><h2 className="text-xl font-semibold">{workspaceMessages[locale].recordAConfirmedFullTelebirrAdjustment}</h2>
    <p className="hint">{workspaceMessages[locale].useTheMerchantRecordForMoneyAlreadyReturnedOrReversedRecordingItR}</p>
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={event=>{
     event.preventDefault();const data=new FormData(event.currentTarget);void send('/admin/billing/adjustments',{
      orderId:data.get('orderId'),kind:data.get('kind'),reference:data.get('reference'),note:data.get('note'),confirmed:data.has('confirmed')});
    }}>
     <Label className="label">{workspaceMessages[locale].payment}<NativeSelect name="orderId" required><NativeSelectOption value="">—</NativeSelectOption>
      {operations.data.orders.map(order=><NativeSelectOption key={order.id} value={order.id}>{order.ref} · {price(Number(order.amount),order.currency,locale)}</NativeSelectOption>)}</NativeSelect></Label>
     <Label className="label">{workspaceMessages[locale].type}<NativeSelect name="kind"><NativeSelectOption value="refund">{workspaceMessages[locale].refund}</NativeSelectOption><NativeSelectOption value="reversal">{workspaceMessages[locale].reversal}</NativeSelectOption></NativeSelect></Label>
     <Label className="label">{workspaceMessages[locale].merchantReference}<Input name="reference" required minLength={5} maxLength={160}/></Label>
     <Label className="label">{workspaceMessages[locale].notes}<Textarea name="note" required minLength={8} maxLength={800}/></Label>
     <Label className="flex items-center gap-2"><Checkbox name="confirmed" required/>{workspaceMessages[locale].confirmedInMerchantRecords}</Label>
     <Button disabled={busy}>{workspaceMessages[locale].recordAdjustment}</Button>
    </form>
   </Card>
   <Card className="p-6"><h2 className="text-xl font-semibold">{workspaceMessages[locale].reconciliation}</h2>
    {operations.data.reconciliation.map(item=><form key={item.id} className="grid gap-2 rounded-xl bg-secondary/40 p-4" onSubmit={event=>{
     event.preventDefault();void send('/admin/billing/reconciliation/'+item.id,{resolution:new FormData(event.currentTarget).get('resolution')});
    }}><p className="font-medium">{item.ref} · {item.status}</p><p className="hint">{item.reason}</p>
     {item.status==='open'&&<><Label className="label">{workspaceMessages[locale].resolution}<Textarea required minLength={8} name="resolution" maxLength={1000}/></Label><Button className="w-fit" disabled={busy}>{workspaceMessages[locale].resolve}</Button></>}
    </form>)}
    {operations.data.adjustments.map(item=><article className="rounded-xl bg-secondary/40 p-4" key={item.id}><h3 className="font-medium">{item.customer} · {item.kind} · {price(Number(item.amount),item.currency,locale)}</h3><p className="hint">{item.reference} · {item.note}</p></article>)}
   </Card>
  </>}
 </div>;
}
