'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, MessageCircle, Send } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { messages, type Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';

type Answer = { answer: string; sources: { title: string; url: string }[] };
export function HelpChat({ locale }: { locale: Locale }) {
  const p = portal[locale];
  const [question,setQuestion] = useState('');
  const ask = useMutation({ mutationFn: (text: string) => api<Answer>('/help/chat',{ method:'POST',body:JSON.stringify({ question:text,locale }) }) });
  return <Card asChild><section className="panel enter enter-later">
    <div className="flex items-center gap-2 font-semibold"><MessageCircle size={20} className="text-brand" aria-hidden />{p.help}</div>
    <form className="mt-4 grid gap-3" onSubmit={(event) => { event.preventDefault(); if (question.trim().length >= 3) ask.mutate(question.trim()); }}>
      <Label className="label" htmlFor="help-message">{p.question}</Label>
      <Textarea id="help-message" className="field min-h-28" value={question} maxLength={400} onChange={(event)=>setQuestion(event.target.value)} placeholder={p.placeholder}/>
      <p className="hint">{p.personalInfo}</p>
      <Button className="justify-self-start" type="submit" disabled={question.trim().length<3 || ask.isPending}>
        <Send size={16} aria-hidden />{ask.isPending ? p.searching : p.ask}
      </Button>
    </form>
    <div aria-live="polite">
      {ask.isError && <p className="mt-4 text-sm text-destructive">{locale==='en' ? ask.error.message : messages[locale].genericError}</p>}
      {ask.data && <div className="mt-5 rounded-xl bg-secondary p-4">
        <p className="whitespace-pre-line leading-relaxed">{ask.data.answer}</p>
        <ul className="mt-3 space-y-1">{ask.data.sources.map((source)=><li key={source.url}>
          <Link href={source.url} className="inline-flex items-center gap-1 text-sm font-medium text-brand underline">{source.title}<ArrowUpRight size={14} aria-hidden /></Link>
        </li>)}</ul>
      </div>}
    </div>
  </section></Card>;
}
