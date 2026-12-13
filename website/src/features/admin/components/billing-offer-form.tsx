'use client';
import { useMemo,useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import { workspaceMessages } from '@/i18n/workspace';
import { roadmapMessages } from '@/i18n/roadmaps';
import { locationOptions } from '@/features/account/location-options';
import { price } from '@/features/billing/types';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminUi } from '../ui-messages';
import { formMessages } from '../form-messages';
import { currencyDigits,parsePriceAmount } from '../price-format';
import { RecordPicker } from './record-picker';
import { ConfirmAction } from './confirm-action';
import type { BillingItem } from './billing-detail';

export function BillingOfferForm({locale,kind,item}:{locale:Locale;kind:'plans'|'prices';item?:BillingItem}){
  return kind==='plans'?<PlanForm locale={locale} item={item}/>:<PriceForm locale={locale} item={item}/>;
}
function PlanForm({locale,item}:{locale:Locale;item?:BillingItem}){
  const t=adminUi[locale],w=workspaceMessages[locale],write=useAdminMutation(),router=useRouter(),base=`/${locale}/admin/billing/plans`;
  return <form className="grid gap-4" onSubmit={event=>{
    event.preventDefault();const data=new FormData(event.currentTarget);
    write.mutate({path:'/admin/billing/plans',method:item?'PUT':'POST',value:{...(item?{code:item.code}:{}),name:data.get('name'),features:data.getAll('features')}},{onSuccess:result=>{if(!item&&result.id)router.replace(base+'/'+encodeURIComponent(result.id));}});
  }}><Label className="grid gap-2">{t.name}<Input name="name" required minLength={2} maxLength={100} defaultValue={item?.name}/></Label>
    <fieldset className="grid gap-3"><legend className="mb-3 font-medium">{t.features}</legend>{['premium_guides','document_reviews','essay_reviews','application_roadmaps'].map(feature=><Label className="flex items-center gap-2" key={feature}><Checkbox name="features" value={feature} defaultChecked={item?.features?.includes(feature)}/>{feature==='application_roadmaps'?roadmapMessages[locale].title:feature==='premium_guides'?t.guides:feature==='document_reviews'?w.documents:w.essays}</Label>)}</fieldset>
    {write.error&&<p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess&&<p role="status" className="text-primary">{t.saved}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={write.isPending}>{t.save}</Button>{item&&<ConfirmAction locale={locale} label={t.delete} disabled={write.isPending} onConfirm={()=>write.mutate({path:'/admin/billing/plans/'+encodeURIComponent(item.id),method:'DELETE'},{onSuccess:()=>router.replace(base)})}/>}</div>
  </form>;
}
function PriceForm({locale,item}:{locale:Locale;item?:BillingItem}){
  const t=adminUi[locale],f=formMessages[locale],write=useAdminMutation(),router=useRouter(),base=`/${locale}/admin/billing/prices`;
  const [provider,setProvider]=useState(item?.provider??'stripe'),[currency,setCurrency]=useState(item?.currency??'USD'),[market,setMarket]=useState(item?.market??''),[error,setError]=useState('');
  const countries=useMemo(()=>locationOptions(locale).countries,[locale]);
  const currencies=useMemo(()=>{const names=new Intl.DisplayNames(locale,{type:'currency'});return [...new Set([currency,...Intl.supportedValuesOf('currency')])].map(code=>({code,label:`${names.of(code)??code} (${code})`})).sort((a,b)=>a.label.localeCompare(b.label,locale));},[locale,currency]);
  const country=(code:string)=>countries.find(c=>c.code===code)?.name??code;
  return <form className="grid gap-4 sm:grid-cols-2" onSubmit={event=>{
    event.preventDefault();setError('');const data=new FormData(event.currentTarget),amount=item?Number(item.amount):parsePriceAmount(String(data.get('amount')),currency);
    if(amount===null){setError(f.invalidAmount);return;}
    const value={...(item?{code:item.code}:{}),planCode:item?.planCode??data.get('planCode'),market:provider==='telebirr'?'ET':market||null,currency:item?.currency??currency,provider:item?.provider??provider,amount,months:item?.months??Number(data.get('months')),providerRef:item?.providerRef??(provider==='stripe'?String(data.get('providerRef')).trim():null),active:data.has('active')};
    write.mutate({path:'/admin/billing/prices',method:item?'PUT':'POST',value},{onSuccess:result=>{if(!item&&result.id)router.replace(base+'/'+encodeURIComponent(result.id));}});
  }}>
    {item?<><dl className="grid gap-4 rounded-xl bg-secondary/50 p-4 sm:col-span-2 sm:grid-cols-3">{[[t.plans,item.planName??item.name],[t.provider,item.provider==='stripe'?'Stripe':'Telebirr'],[t.currency,item.currency],[t.amount,price(Number(item.amount),item.currency!,locale)],[t.months,String(item.months)],...(item.providerRef?[[t.providerRef,item.providerRef]]:[])].map(([label,value])=><div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-all font-medium">{value}</dd></div>)}</dl><p className="text-sm text-muted-foreground sm:col-span-2">{f.immutablePrice}</p></>:<>
      <div className="grid gap-2 sm:col-span-2"><Label>{t.plans}</Label><RecordPicker locale={locale} endpoint="/admin/billing/plans/list" name="planCode" required initial={{id:'premium',label:'Premium'}}/></div>
      <Label className="grid gap-2">{t.provider}<FormSelect value={provider} onValueChange={value=>{setProvider(value);if(value==='telebirr'){setMarket('ET');setCurrency('ETB');}}}><FormSelectOption value="stripe">Stripe</FormSelectOption><FormSelectOption value="telebirr">Telebirr</FormSelectOption></FormSelect></Label>
      {provider==='stripe'&&<Label className="grid gap-2">{t.currency}<FormSelect value={currency} onValueChange={setCurrency}>{currencies.map(option=><FormSelectOption key={option.code} value={option.code}>{option.label}</FormSelectOption>)}</FormSelect></Label>}
      <Label className="grid gap-2">{t.amount}{provider==='telebirr'&&' (ETB)'}<Input name="amount" type="number" required min={10**-currencyDigits(currency)} max={100000000/10**currencyDigits(currency)} step={10**-currencyDigits(currency)} aria-describedby="price-amount-help"/></Label>
      <Label className="grid gap-2">{t.months}<Input name="months" type="number" required min={1} max={24} defaultValue={1}/></Label>
      <p id="price-amount-help" className="text-sm text-muted-foreground sm:col-span-2">{f.priceAmountHelp}</p>
      {provider==='stripe'&&<Label className="grid gap-2 sm:col-span-2">{t.providerRef}<Input name="providerRef" required pattern="price_[A-Za-z0-9]+" placeholder="price_…" aria-describedby="provider-price-help"/><span id="provider-price-help" className="text-sm font-normal text-muted-foreground">{f.providerPriceHelp}</span></Label>}
    </>}
    {provider==='stripe'?<Label className="grid gap-2">{t.market}<FormSelect value={market} onValueChange={setMarket}><FormSelectOption value="">{f.allMarkets}</FormSelectOption>{countries.map(option=><FormSelectOption key={option.code} value={option.code}>{option.name}</FormSelectOption>)}</FormSelect></Label>:<p className="text-sm text-muted-foreground">{country('ET')} · ETB</p>}
    <Label className="flex items-center gap-2"><Checkbox name="active" defaultChecked={item?.active??true}/>{t.active}</Label>
    {(error||write.error)&&<p role="alert" className="text-destructive sm:col-span-2">{error||write.error?.message}</p>}{write.isSuccess&&<p role="status" className="text-primary sm:col-span-2">{t.saved}</p>}
    <div className="flex flex-wrap gap-2 sm:col-span-2"><Button disabled={write.isPending}>{t.save}</Button>{item&&<ConfirmAction locale={locale} label={t.archive} disabled={write.isPending} onConfirm={()=>write.mutate({path:'/admin/billing/prices/'+encodeURIComponent(item.id),method:'DELETE'},{onSuccess:()=>router.replace(base)})}/>}</div>
  </form>;
}
