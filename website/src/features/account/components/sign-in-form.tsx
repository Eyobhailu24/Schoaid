'use client';

import { ProviderButton } from './provider-button';
import { accountMessages } from '../messages';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import Link from 'next/link';
import { Send, LogIn, UserRoundPlus } from 'lucide-react';
import { portal } from '@/i18n/portal';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/api/auth';
import { messages, type Locale } from '@/i18n/messages';
import { siteMessages } from '@/i18n/site';

export function SignInForm({ locale, next, google, facebook, telegram, emailPassword,reauth=false }: { locale: Locale; next: string; google: boolean; facebook:boolean; telegram:boolean; emailPassword: boolean;reauth?:boolean }) {
  const m = messages[locale];
  const p = portal[locale];
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [providerBusy,setProviderBusy]=useState<string>();
  const [error, setError] = useState('');
  const router = useRouter();
  const query = useQueryClient();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const data = new FormData(event.currentTarget);
    const fields = { email: String(data.get('email')).trim(), password: String(data.get('password')) };
    try {
      const result = create
        ? await authClient.signUp.email({ ...fields, name: String(data.get('name')).trim() })
        : await authClient.signIn.email(fields);
      if (result.error) { setError(locale === 'en' ? result.error.message || m.genericError : m.genericError); return; }
      query.clear();
      router.replace(create&&!result.data?.token?`/${locale}/verify-email?verify=1`:next);
      router.refresh();
    } catch {
      setError(m.genericError);
    } finally {
      setBusy(false);
    }
  }

  return <Card className="enter mx-auto w-full max-w-md gap-5 p-7 sm:p-9">
    <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-primary">{create ? <UserRoundPlus/> : <LogIn/>}</span>
    <h1 className="text-2xl font-semibold tracking-tight">{create ? m.signUp : m.signIn}</h1>
    {reauth&&<p className="text-sm text-muted-foreground">{accountMessages[locale].reauthHelp}</p>}
    {emailPassword && <form className="grid gap-4" onSubmit={submit}>
      {create && <Label className="label">{m.name}<Input name="name" required maxLength={100} className="field" autoComplete="name" /></Label>}
      <Label className="label">{m.email}<Input name="email" type="email" required className="field" autoComplete="email" /></Label>
      <div>
        <Label className="label">{m.password}<Input name="password" type="password" required minLength={create ? 10 : undefined} maxLength={128} className="field"
          aria-describedby={create ? 'password-hint' : undefined} autoComplete={create ? 'new-password' : 'current-password'} /></Label>
        {create && <p className="hint mt-1" id="password-hint">{m.allowPassword}</p>}
      </div>
      <Button disabled={busy} type="submit">{busy ? m.loading : create ? m.signUp : m.signIn}</Button>
      {!create && <Link href={`/${locale}/forgot-password`} className="rounded-lg py-2 text-center text-sm text-primary underline underline-offset-4">{siteMessages[locale].forgot}</Link>}
    </form>}
    <div className="grid gap-2">
      {([{ provider:'google', label:p.google, enabled:google }, { provider:'facebook', label:p.facebook, enabled:facebook }] as const).map(({provider,label,enabled}) =>
        <ProviderButton key={provider} provider={provider} label={label} busy={providerBusy===provider} disabled={!enabled||busy} onClick={()=>{if(busy)return;setBusy(true);setProviderBusy(provider);setError('');void authClient.signIn.social({provider,callbackURL:next,errorCallbackURL:`/${locale}/verify-email`}).then(result=>{if(result.error)setError(result.error.message||m.genericError);}).catch(()=>setError(m.genericError)).finally(()=>{setBusy(false);setProviderBusy(undefined);});}}/>)}
      <ProviderButton provider="telegram" label={p.telegram} busy={providerBusy==='telegram'} disabled={!telegram||busy} onClick={()=>{if(busy)return;setBusy(true);setProviderBusy('telegram');window.location.assign(`/api/auth/telegram/start?locale=${locale}`);}}/>
    </div>
    {(!google && !facebook && !telegram && !emailPassword) && <p role="alert" className="mt-3 text-sm text-destructive">{m.signInUnavailable}</p>}
    <Button asChild variant="ghost" className="w-full"><Link href={`/${locale}/verify-email?next=${encodeURIComponent(next)}`}>{locale==='am'?'በኢሜይል ኮድ ይግቡ':'Continue with an email code'}</Link></Button>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {emailPassword && !reauth && <Button variant="ghost" className="w-full" onClick={() => { setCreate(!create); setError(''); }}>
      {create ? m.signIn : m.signUp}
    </Button>}
  </Card>;
}
