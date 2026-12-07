'use client';
import { Card } from "@/components/ui/card";
import { useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { messages } from '@/i18n/messages';

export default function ErrorScreen({ reset }: { reset: () => void }) {
  const m = messages[useLocale() === 'am' ? 'am' : 'en'];
  return <main className="shell py-16"><Card asChild><section className="panel max-w-lg">
    <h1 className="text-xl font-semibold">{m.setupError}</h1><Button className="mt-4" onClick={reset}>{m.retry}</Button>
  </section></Card></main>;
}
