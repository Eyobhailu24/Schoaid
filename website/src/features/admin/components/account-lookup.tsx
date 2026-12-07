'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { messages,type Locale } from '@/i18n/messages';

type Found={id:string;name:string;email:string;verified:boolean;roles?:string[];permissions?:string[]};
export function AccountLookup({locale}:{locale:Locale}) {
 const [found,setFound]=useState<Found>();const [error,setError]=useState('');const [busy,setBusy]=useState(false);
 const am=locale==='am',m=messages[locale];
 return <div className="grid gap-3"><Card asChild><form className="panel flex flex-wrap items-end gap-3" onSubmit={async event=>{
  event.preventDefault();if(busy)return;const form=new FormData(event.currentTarget);setBusy(true);setError('');setFound(undefined);
  try{setFound(await api<Found>(`/admin/accounts?email=${encodeURIComponent(String(form.get('email')).trim())}`));}
  catch(e){setError(e instanceof Error?e.message:m.genericError);}finally{setBusy(false);}
 }}>
  <Label className="label flex-1">{m.email}<Input className="field" required name="email" type="email"/></Label>
  <Button disabled={busy}>{m.search}</Button>
 </form></Card>
 {error&&<p role="alert" className="text-destructive">{error}</p>}
 {found&&<Card asChild><article className="panel grid gap-2"><h2 className="font-semibold">{found.name}</h2><p className="hint break-all">{found.email}</p>
  <p className="hint">{found.verified?(am?'ኢሜይል ተረጋግጧል':'Email verified'):(am?'ኢሜይል ማረጋገጫ በመጠበቅ ላይ':'Email verification pending')}</p>
  {!!found.roles?.length&&<p>{found.roles.join(' · ')}</p>}
  {!!found.permissions?.length&&<details><summary className="cursor-pointer font-medium">{am?'የመለያው ፈቃዶች':'Effective permissions'}</summary>
   <ul className="mt-2 list-inside list-disc text-sm">{found.permissions.map(label=><li key={label}>{label}</li>)}</ul></details>}
 </article></Card>}
 </div>;
}
