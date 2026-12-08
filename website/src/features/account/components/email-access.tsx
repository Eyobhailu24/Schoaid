'use client';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import { workspaceMessages } from '@/i18n/workspace';
import { authClient } from '@/lib/api/auth';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
export function EmailAccess({ locale, verify = false,next }: {
    locale: Locale;
    verify?: boolean;next?:string;
}) {
    const am = locale === 'am';
    const [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [email, setEmail] = useState('');
    const router = useRouter();
    const client = useQueryClient();
    return <Card className="mx-auto w-full max-w-md p-7">
  <Logo /><h1 className="text-2xl font-semibold">{am ? 'ኢሜይልዎን ያረጋግጡ' : verify ? 'Verify your email' : 'Continue with email'}</h1>
  <p className="hint">{workspaceMessages[locale].useTheCodeSentToYourEmailAddress}</p>
  <form className="grid gap-4" onSubmit={async (event) => {
            event.preventDefault();
            if (busy)
                return;
            setBusy(true);
            setError('');
            const data = new FormData(event.currentTarget);
            try {
                const result = !sent ? await authClient.emailOtp.sendVerificationOtp({ email, type: verify ? 'email-verification' : 'sign-in' }) :
                    verify ? await authClient.emailOtp.verifyEmail({ email, otp: String(data.get('otp')) }) :
                        await authClient.signIn.emailOtp({ email, otp: String(data.get('otp')) });
                if (result.error)
                    throw new Error(result.error.message ?? 'Try again.');
                if (sent) {
                    client.clear();
                    router.replace(next??('/' + locale + '/auth/complete'));
                    router.refresh();
                }
                else
                    setSent(true);
            }
            catch (e) {
                setError(e instanceof Error ? e.message : 'Try again.');
            }
            finally {
                setBusy(false);
            }
        }}>
   <Label className="label">{workspaceMessages[locale].email}<Input type="email" autoComplete="email" required value={email} readOnly={sent} onChange={e => setEmail(e.target.value.trim())}/></Label>
   {sent && <Label className="label">{workspaceMessages[locale].code2}<Input name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6}/></Label>}
   {error && <p className="text-destructive" role="alert">{error}</p>}
   <Button disabled={busy}>{am ? 'ቀጥል' : sent ? 'Verify code' : 'Send code'}</Button>
   {sent && <Button variant="ghost" type="button" onClick={() => setSent(false)}>{workspaceMessages[locale].sendAnotherCode}</Button>}
  </form>
 </Card>;
}
