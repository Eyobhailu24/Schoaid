'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UserRound,Mail,ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Locale } from '@/i18n/messages';
import { changeAccountEmail,saveAccountName,verifyAccountEmail,type AccountDetails as Details } from '../api';
import { useAccountAction,useAccountSettings } from '../hooks/use-account-settings';
import { accountMessages } from '../messages';
import { AccountFeedback } from './account-feedback';

export function AccountDetails({locale,initial,base}:{locale:Locale;initial:Details;base:string}){
  const t=accountMessages[locale],settings=useAccountSettings(initial),user=settings.data;
  const name=useAccountAction(user.id),email=useAccountAction(user.id),verify=useAccountAction(user.id),query=useSearchParams();
  const [validation,setValidation]=useState('');
  return <div className="grid gap-5">
    {query.has('error')?<AccountFeedback locale={locale} error={new Error(t.verificationError)}/>:query.has('emailChange')&&<p role="status" className="rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">{t.verificationProcessed}</p>}
    <Card className="gap-5 p-5 sm:p-7"><div className="flex items-start gap-3"><UserRound className="mt-1 shrink-0 text-primary" size={21}/><div><h3 className="text-lg font-semibold">{t.identity}</h3><p className="mt-1 text-sm text-muted-foreground">{t.nameHelp}</p></div></div>
      <form key={user.name} className="grid max-w-2xl gap-4" onSubmit={event=>{event.preventDefault();const value=String(new FormData(event.currentTarget).get('name')).trim();name.mutate(()=>saveAccountName(value));}}>
        <Label className="grid gap-2">{t.name}<Input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={user.name}/></Label>
        <AccountFeedback locale={locale} error={name.error} notice={name.isSuccess?t.saved:undefined}/>
        <Button className="justify-self-start" disabled={name.isPending}>{name.isPending?t.saving:t.saveName}</Button>
      </form>
    </Card>
    <Card className="gap-5 p-5 sm:p-7"><div className="flex items-start gap-3"><Mail className="mt-1 shrink-0 text-primary" size={21}/><div><h3 className="text-lg font-semibold">{t.email}</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{t.emailHelp}</p></div></div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-secondary/60 p-4"><p className="break-all font-medium">{user.email}</p><Badge variant="secondary"><ShieldCheck size={14}/>{user.emailVerified?t.verified:t.unverified}</Badge></div>
      {!user.emailEnabled?<p className="text-sm text-muted-foreground">{t.mailUnavailable}</p>:!user.emailVerified?<div className="grid gap-3"><p className="text-sm text-muted-foreground">{t.verifyBeforeChange}</p><Button variant="outline" className="justify-self-start" disabled={verify.isPending} onClick={()=>verify.mutate(()=>verifyAccountEmail(user.email,window.location.origin+base+'/account?emailChange=1'))}>{t.verifyEmail}</Button><AccountFeedback locale={locale} error={verify.error} notice={verify.isSuccess?t.verificationSent:undefined}/></div>:<form className="grid max-w-2xl gap-4" onSubmit={event=>{
        event.preventDefault();email.reset();setValidation('');const data=new FormData(event.currentTarget),value=String(data.get('email')).trim().toLowerCase();
        if(value!==String(data.get('confirmation')).trim().toLowerCase()){setValidation(t.emailMismatch);return;}
        if(value===user.email.toLowerCase()){setValidation(t.sameEmail);return;}
        email.mutate(()=>changeAccountEmail(value,window.location.origin+base+'/account?emailChange=1'));
      }}>
        <div className="grid gap-4 sm:grid-cols-2"><Label className="grid gap-2">{t.newEmail}<Input name="email" type="email" autoComplete="email" required maxLength={254}/></Label><Label className="grid gap-2">{t.confirmEmail}<Input name="confirmation" type="email" autoComplete="off" required maxLength={254}/></Label></div>
        <AccountFeedback locale={locale} error={validation?new Error(validation):email.error} notice={email.isSuccess?t.emailPending:undefined}/>
        <Button className="justify-self-start" disabled={email.isPending}>{email.isPending?t.saving:t.requestEmail}</Button>
      </form>}
    </Card>
  </div>;
}
