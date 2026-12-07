'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2, KeyRound, ArrowLeft } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { authClient } from '@/lib/api/auth';
import type { Locale } from '@/i18n/messages';
import { siteMessages } from '@/i18n/site';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function PasswordRecovery({ locale, mode, token, invalid = false }: { locale: Locale; mode: 'request' | 'reset'; token?: string; invalid?: boolean }) {
  const t = siteMessages[locale];
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(invalid || (mode === 'reset' && !token));
  const cache = useQueryClient();
  return <Card className="enter mx-auto w-full max-w-md gap-5 p-7 sm:p-9">
    <span className="grid size-12 place-items-center rounded-2xl bg-secondary text-primary">{done ? <CheckCircle2/> : <KeyRound/>}</span>
    <h1 className="text-2xl font-semibold tracking-tight">{done ? mode === 'request' ? t.sent : t.resetDone : mode === 'request' ? t.forgotTitle : t.resetTitle}</h1>
    {done ? <p role="status" className="text-sm leading-7 text-muted-foreground">{mode === 'request' ? t.sentCopy : t.resetDoneCopy}</p> : expired ? <p role="alert" className="text-sm leading-7 text-destructive">{t.invalidLink}</p> : <>
      {mode === 'request' && <p className="text-sm leading-7 text-muted-foreground">{t.forgotCopy}</p>}
      <form className="grid gap-4" onSubmit={async event => {
        event.preventDefault(); if (busy) return;
        setError(''); const fields = new FormData(event.currentTarget);
        const password = String(fields.get('password') || '');
        if (mode === 'reset' && password !== fields.get('confirmation')) { setError(t.mismatch); return; }
        setBusy(true);
        try {
          const result = mode === 'request'
            ? await authClient.requestPasswordReset({ email: String(fields.get('email')).trim(), redirectTo: `${window.location.origin}/${locale}/reset-password` })
            : await authClient.resetPassword({ newPassword: password, token: token! });
          if (result.error) {
            if (mode === 'reset' && result.error.code === 'INVALID_TOKEN') setExpired(true);
            else setError(t.resetError);
            return;
          }
          if (mode === 'reset') { cache.clear(); window.history.replaceState(null, '', `/${locale}/reset-password`); }
          setDone(true);
        } catch { setError(t.resetError); } finally { setBusy(false); }
      }}>
        {mode === 'request' ? <Label className="label">{t.email}<Input name="email" type="email" autoComplete="email" maxLength={254} required/></Label> : <>
          <Label className="label">{t.password}<Input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} aria-describedby="recovery-password-hint" required/></Label>
          <p className="hint" id="recovery-password-hint">{t.passwordHint}</p>
          <Label className="label">{t.confirm}<Input name="confirmation" type="password" autoComplete="new-password" minLength={10} maxLength={128} required/></Label>
        </>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button disabled={busy} type="submit">{busy ? mode === 'request' ? t.sending : t.saving : mode === 'request' ? t.sendLink : t.savePassword}</Button>
      </form>
    </>}
    {expired && <Button asChild><Link href={`/${locale}/forgot-password`}>{t.requestAgain}</Link></Button>}
    <Button variant="ghost" asChild><Link href={`/${locale}/sign-in`}><ArrowLeft size={16}/>{t.backSignIn}</Link></Button>
  </Card>;
}
