'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import { accountMessages } from '../messages';
import { useAccountAction } from '../hooks/use-account-settings';
import { AccountFeedback } from './account-feedback';
export function AccountSettings({locale,userId}:{locale:Locale;userId:string}){
  const t=accountMessages[locale],[confirmed,setConfirmed]=useState(false),save=useAccountAction(userId);
  const closure=useQuery({queryKey:['account-closure',userId],queryFn:({signal})=>api<{requestedAt:string}|null>('/account/closure',{signal}),retry:false});
  return <Card className="gap-4 p-5 sm:p-7"><h3 className="text-lg font-semibold">{t.closure}</h3><p className="max-w-2xl text-sm leading-6 text-muted-foreground">{t.closureCopy}</p>
    {closure.data&&<p className="text-sm font-medium">{t.closureScheduled}</p>}
    {!closure.data&&!closure.isPending&&!closure.isError&&<Label className="flex items-center gap-3"><Checkbox checked={confirmed} onCheckedChange={value=>setConfirmed(value===true)}/>{t.closureConfirm}</Label>}
    <Button variant="outline" className="justify-self-start" disabled={save.isPending||closure.isPending||closure.isError||!closure.data&&!confirmed} onClick={()=>save.mutate(()=>api('/account/closure'+(closure.data?'/cancel':''),{method:'POST',body:JSON.stringify({confirm:true})}),{onSuccess:async()=>{setConfirmed(false);await closure.refetch();}})}>{closure.data?t.cancelClosure:t.scheduleClosure}</Button>
    <AccountFeedback locale={locale} error={closure.error??save.error} notice={save.isSuccess?t.saved:undefined}/>
  </Card>;
}
