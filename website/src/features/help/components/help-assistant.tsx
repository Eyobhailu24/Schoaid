'use client';
import { MessageCircle,ArrowUpRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { assistantMessages } from '@/i18n/assistant';
import type { Locale } from '@/i18n/messages';
import { useAssistant } from './assistant-provider';
export function HelpAssistant({locale}:{locale:Locale}){
 const chat=useAssistant(),t=assistantMessages[locale];
 return <Card className="order-first gap-4 p-7 lg:order-last"><MessageCircle size={28} className="text-primary"/><h2 className="text-xl font-semibold">{t.title}</h2><p className="text-sm leading-7 text-muted-foreground">{t.welcome}</p><Button className="self-start" onClick={chat.openChat}>{t.open}<ArrowUpRight size={16}/></Button></Card>;
}
