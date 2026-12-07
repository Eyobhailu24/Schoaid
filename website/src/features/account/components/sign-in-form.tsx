'use client';

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import Link from 'next/link';
import { Send } from 'lucide-react';
import { Logo } from '@/components/logo';
import { portal } from '@/i18n/portal';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/api/auth';
import { messages, type Locale } from '@/i18n/messages';

export function SignInForm({ locale, next, google, facebook, telegram, emailPassword }: { locale: Locale; next: string; google: boolean; facebook:boolean; telegram:boolean; emailPassword: boolean }) {
  const m = messages[locale];
  const p = portal[locale];
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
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

  return <Card asChild><section className="panel enter mx-auto w-full max-w-md p-7 sm:p-9"><div className="mb-6"><Logo/></div>
    <h1 className="text-3xl font-bold tracking-tight">{create ? m.signUp : m.signIn}</h1>
    {emailPassword && <form className="mt-5 grid gap-4" onSubmit={submit}>
      {create && <Label className="label">{m.name}<Input name="name" required maxLength={100} className="field" autoComplete="name" /></Label>}
      <Label className="label">{m.email}<Input name="email" type="email" required className="field" autoComplete="email" /></Label>
      <div>
        <Label className="label">{m.password}<Input name="password" type="password" required minLength={create ? 10 : undefined} maxLength={128} className="field"
          aria-describedby={create ? 'password-hint' : undefined} autoComplete={create ? 'new-password' : 'current-password'} /></Label>
        {create && <p className="hint mt-1" id="password-hint">{m.allowPassword}</p>}
      </div>
      <Button disabled={busy} type="submit">{busy ? m.loading : create ? m.signUp : m.signIn}</Button>
    </form>}
    <div className="mt-5 grid gap-2">
      {([{ provider:'google', label:p.google, enabled:google, symbol:'G' },
        { provider:'facebook', label:p.facebook, enabled:facebook, symbol:'f' }] as const).map(({provider,label,enabled,symbol}) =>
        <Button variant="outline" key={provider} disabled={!enabled || busy} onClick={async () => {
          try {
            const response = await authClient.signIn.social({ provider, callbackURL:next,errorCallbackURL:`/${locale}/verify-email` });
            if (response.error) setError(m.genericError);
          } catch { setError(m.genericError); }
        }}><span className="text-base font-bold" aria-hidden>{symbol}</span>{label}{!enabled && <span className="hint">{p.unavailable}</span>}</Button>)}
      {telegram ? <Button variant="outline" onClick={()=>window.location.assign(`/api/auth/telegram/start?locale=${locale}`)}><Send size={16}/>{p.telegram}</Button>
        : <Button variant="outline" disabled><Send size={16}/>{p.telegram}<span className="hint">{p.unavailable}</span></Button>}
    </div>
    {(!google && !facebook && !telegram && !emailPassword) && <p role="alert" className="mt-3 text-sm text-destructive">{m.signInUnavailable}</p>}
    <Button asChild variant="ghost" className="mt-3 w-full"><Link href={`/${locale}/verify-email`}>{locale==='am'?'በኢሜይል ኮድ ይግቡ':'Continue with an email code'}</Link></Button>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {emailPassword && <Button variant="ghost" className="mt-3 w-full" onClick={() => { setCreate(!create); setError(''); }}>
      {create ? m.signIn : m.signUp}
    </Button>}
  </section></Card>;
}
