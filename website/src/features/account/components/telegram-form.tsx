'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/i18n/messages';
import { messages } from '@/i18n/messages';
import { portal } from '@/i18n/portal';

export function TelegramForm({locale}:{locale:Locale}) {
 const p=portal[locale]; const m=messages[locale];
 const [email,setEmail]=useState(''); const [sent,setSent]=useState(false); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
 return <Card asChild><form className="panel enter mx-auto grid max-w-md gap-4" onSubmit={async event=>{
  event.preventDefault(); const data=new FormData(event.currentTarget); setBusy(true); setError('');
  try {
    const response=await fetch(`/api/auth/telegram/${sent?'verify':'email'}`,{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify(sent?{email,code:String(data.get('code'))}:{email})});
    const result=await response.json();
    if (!response.ok) throw new Error(result.message || m.genericError);
    if (sent) window.location.assign(result.destination || `/${locale}/dashboard`);
    else setSent(true);
  } catch(e) {setError(e instanceof Error?e.message:m.genericError);} finally {setBusy(false);}
 }}>
   <h1 className="text-2xl font-bold">{p.telegram}</h1>
   <Label className="label">{m.email}<Input className="field" type="email" required value={email} readOnly={sent} onChange={event=>setEmail(event.target.value)}/></Label>
   {sent && <Label className="label">{p.code}<Input className="field" name="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}"/></Label>}
   {error && <p role="alert" className="text-destructive">{error}</p>}{sent && <p className="hint">{p.verifyHint}</p>}
   <Button disabled={busy}>{sent?p.verifyCode:p.sendCode}</Button>
 </form></Card>;
}
