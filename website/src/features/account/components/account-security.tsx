'use client';
import Link from 'next/link';
import { useState } from 'react';
import { KeyRound,Link2,Send } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PasswordInput } from '@/components/ui/password-input';
import type { Locale } from '@/i18n/messages';
import { changeAccountPassword,requestAccountPassword,type AccountDetails } from '../api';
import { useAccountAction,useAccountSettings } from '../hooks/use-account-settings';
import { accountMessages } from '../messages';
import { AccountFeedback } from './account-feedback';

export function AccountSecurity({locale,initial,telegram}:{locale:Locale;initial:AccountDetails;telegram:boolean}){
  const t=accountMessages[locale],settings=useAccountSettings(initial),user=settings.data,change=useAccountAction(user.id),recovery=useAccountAction(user.id);
  const [error,setError]=useState<unknown>(),[notice,setNotice]=useState('');
  return <div className="grid gap-5">
    <Card className="gap-5 p-5 sm:p-7"><div className="flex items-start gap-3"><KeyRound size={21} className="mt-1 shrink-0 text-primary"/><div><h3 className="text-lg font-semibold">{t.password}</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{user.hasPassword?t.passwordSessionHelp:t.noPassword}</p></div></div>
      {!user.passwordEnabled?<p className="text-sm text-muted-foreground">{t.passwordUnavailable}</p>:user.hasPassword?<form className="grid max-w-2xl gap-4" onSubmit={async event=>{
        event.preventDefault();const form=event.currentTarget,values=new FormData(form),current=String(values.get('current')),password=String(values.get('password'));setError(undefined);setNotice('');
        if(password!==values.get('confirmation')){setError(new Error(t.mismatch));return;}
        if(password===current){setError(new Error(t.samePassword));return;}
        try{await change.mutateAsync(()=>changeAccountPassword(current,password));form.reset();setNotice(t.passwordSaved);}catch(error){setError(error);}finally{change.reset();}
      }}>
        <div className="grid gap-2"><Label htmlFor="current-password">{t.currentPassword}</Label><PasswordInput id="current-password" name="current" autoComplete="current-password" required maxLength={128} showLabel={t.showPassword} hideLabel={t.hidePassword}/></div>
        <div className="grid gap-4 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="new-password">{t.newPassword}</Label><PasswordInput id="new-password" name="password" autoComplete="new-password" aria-describedby="password-requirements" minLength={10} maxLength={128} required showLabel={t.showPassword} hideLabel={t.hidePassword}/></div><div className="grid gap-2"><Label htmlFor="confirm-password">{t.confirmPassword}</Label><PasswordInput id="confirm-password" name="confirmation" autoComplete="new-password" minLength={10} maxLength={128} required showLabel={t.showPassword} hideLabel={t.hidePassword}/></div></div>
        <p id="password-requirements" className="text-sm text-muted-foreground">{t.passwordHelp}</p><AccountFeedback locale={locale} error={error} notice={notice}/>
        <div className="flex flex-wrap items-center gap-3"><Button disabled={change.isPending}>{change.isPending?t.saving:t.updatePassword}</Button>{user.emailEnabled&&<Button asChild variant="ghost"><Link href={`/${locale}/forgot-password`}>{t.forgotPassword}</Link></Button>}</div>
      </form>:user.emailEnabled?<div className="grid gap-3"><Button className="justify-self-start" disabled={recovery.isPending} onClick={()=>recovery.mutate(()=>requestAccountPassword(user.email,window.location.origin+`/${locale}/reset-password`))}>{t.setupPassword}</Button><AccountFeedback locale={locale} error={recovery.error} notice={recovery.isSuccess?t.verificationSent:undefined}/></div>:<p className="text-sm text-muted-foreground">{t.mailUnavailable}</p>}
    </Card>
    <Card className="gap-5 p-5 sm:p-7"><div className="flex items-center gap-3"><Link2 size={21} className="text-primary"/><h3 className="text-lg font-semibold">{t.signInMethods}</h3></div>
      <div className="flex flex-wrap gap-2">{user.providers.map(provider=><Badge variant="secondary" key={provider}>{provider==='credential'?t.passwordMethod:provider.charAt(0).toUpperCase()+provider.slice(1)}</Badge>)}{user.emailEnabled&&<Badge variant="secondary">{t.emailCode}</Badge>}</div>
      {user.providers.includes('telegram')?<p className="text-sm text-muted-foreground">{t.telegramConnected}</p>:telegram&&<Button className="justify-self-start" variant="outline" onClick={()=>window.location.assign(`/api/auth/telegram/start?locale=${locale}&link=1`)}><Send size={16}/>{t.linkTelegram}</Button>}
    </Card>
  </div>;
}
