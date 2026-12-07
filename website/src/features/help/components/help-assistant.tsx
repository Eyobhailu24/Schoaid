'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { MessageCircle, ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { portal } from '@/i18n/portal';
import type { Locale } from '@/i18n/messages';

const Chat = dynamic(() => import('./chat').then(module => module.HelpChat), { loading: () => <Skeleton className="h-80 w-full rounded-2xl"/> });
export function HelpAssistant({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false); const t = portal[locale];
  return open ? <Chat locale={locale}/> : <Card className="enter gap-4 p-7"><span className="grid size-12 place-items-center rounded-2xl bg-secondary text-primary"><MessageCircle size={24}/></span>
    <h2 className="text-xl font-semibold">{t.help}</h2><p className="max-w-md text-sm leading-7 text-muted-foreground">{t.helpCopy}</p>
    <Button className="self-start" onClick={() => setOpen(true)}>{t.ask}<ArrowUpRight size={16}/></Button>
  </Card>;
}
