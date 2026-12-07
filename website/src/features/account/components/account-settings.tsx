'use client';
import { workspaceMessages } from '@/i18n/workspace';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';

export function AccountSettings({locale}:{locale:Locale}){
 const am=locale==='am';const [confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const closure=useQuery({queryKey:['account-closure'],queryFn:()=>api<{requestedAt:string}|null>('/account/closure')});
 return <Card className="max-w-3xl p-6">
  <h2 className="text-lg font-semibold">{workspaceMessages[locale].account}</h2>
  <Button variant="outline" className="w-fit" asChild><Link href={'/'+locale+'/verify-email?verify=1'}>{workspaceMessages[locale].verifyEmail}</Link></Button>
  <p className="hint">{workspaceMessages[locale].accountClosureTakesEffectAfter30DaysYouCanCancelItBeforeThenPerso}</p>
  {!closure.data&&<Label className="flex items-center gap-2"><Checkbox checked={confirmed} onCheckedChange={v=>setConfirmed(v===true)}/>{workspaceMessages[locale].iWantToScheduleAccountClosure}</Label>}
  <Button variant="outline" className="w-fit" disabled={busy||(!closure.data&&!confirmed)} onClick={async()=>{
   setBusy(true);setError('');
   try{await api('/account/closure'+(closure.data?'/cancel':''),{method:'POST',body:JSON.stringify({confirm:true})});await closure.refetch();}
   catch(e){setError(e instanceof Error?e.message:'Try again.');}finally{setBusy(false);}
  }}>{closure.data?(workspaceMessages[locale].cancelClosure):(workspaceMessages[locale].scheduleClosure)}</Button>
  {error&&<p className="text-destructive" role="alert">{error}</p>}
 </Card>;
}
