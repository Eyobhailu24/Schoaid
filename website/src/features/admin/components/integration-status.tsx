'use client';
import { useState } from 'react';
import { Check, Copy, PlugZap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Locale } from '@/i18n/messages';
import { integrationMessages } from '@/i18n/integrations';

export type Readiness = { integrations: { id: string; status: 'configured' | 'missing' | 'invalid'; missing: string[]; issues: string[] }[]; callbacks: Record<string, string> };
export function IntegrationStatus({ locale, data }: { locale: Locale; data: Readiness }) {
  const t = integrationMessages[locale]; const [copied, setCopied] = useState(''); const [failed, setFailed] = useState(false);
  return <div className="grid gap-5"><Card className="p-5"><p className="text-sm leading-7 text-muted-foreground">{t.notice}</p></Card>
    <div className="grid gap-4 xl:grid-cols-2">{data.integrations.map(item => <Card key={item.id} className="gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><PlugZap size={18} className="text-primary"/>{t[item.id as keyof typeof t] || item.id}</h2><Badge variant={item.status === 'configured' ? 'secondary' : 'outline'}>{t[item.status]}</Badge></div>
      {item.missing.length > 0 && <div><p className="mb-2 text-xs font-medium text-muted-foreground">{t.missingKeys}</p><ul className="grid gap-1">{item.missing.map(key => <li className="break-all font-mono text-xs" key={key}>{key}</li>)}</ul></div>}
      {item.issues.map(issue => <p role="alert" className="text-sm text-destructive" key={issue}>{issue}</p>)}
      {data.callbacks[item.id] && <div className="rounded-xl bg-secondary p-3"><p className="mb-2 text-xs font-medium">{t.callback}</p><code className="block break-all text-xs leading-6">{data.callbacks[item.id]}</code><Button className="mt-2 px-3 text-xs" variant="ghost" onClick={async () => { try { await navigator.clipboard.writeText(data.callbacks[item.id]); setCopied(item.id); setFailed(false); } catch { setFailed(true); } }}>{copied === item.id ? <Check size={14}/> : <Copy size={14}/>} {copied === item.id ? t.copied : t.copy}</Button></div>}
      {item.id === 'discovery' && <p className="hint leading-7">{t.discoveryNote}</p>}{item.id === 'storage' && <p className="hint leading-7">{t.storageNote}</p>}
    </Card>)}</div>{failed && <p role="status" className="hint">{t.copyFailed}</p>}
  </div>;
}
