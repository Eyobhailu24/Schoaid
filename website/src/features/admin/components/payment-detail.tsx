'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { price } from '@/features/billing/types';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { downloadPrivate } from '@/lib/api/upload';
import Link from 'next/link';
import { useState } from 'react';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminUi } from '../ui-messages';
import { PaymentDecision,type PaymentClaim } from './payment-decision';
export function PaymentDetail({ locale, item }: {
    locale: Locale;
    item: PaymentClaim;
}) {
    const actor = useAdminAccount(), t = adminUi[locale], p = portal[locale], write = useAdminMutation(), [error, setError] = useState('');
    const queue = item.status === 'needs_new_proof' ? 'awaiting-proof' : ['approved', 'rejected'].includes(item.status) ? 'resolved' : 'needs-review';
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={`/${locale}/admin/payments/${queue}`}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item.customer}</h1><Card className="gap-4 p-6">
  <p className="text-xl font-semibold">{price(Number(item.amount), item.currency, locale)}</p><p className="text-muted-foreground">{item.ref} · {item.status.replaceAll('_', ' ')}</p>{item.submittedRef && <p>{p.reference}: {item.submittedRef}</p>}{item.reason && <p>{item.reason}</p>}
  {item.fields && <dl className="grid gap-2 sm:grid-cols-2">{Object.entries(item.fields).filter(([, value]) => typeof value === 'string' || typeof value === 'number').map(([key, value]) => <div key={key}><dt className="text-sm text-muted-foreground">{key}</dt><dd>{String(value)}</dd></div>)}</dl>}
  {actor.paymentEvidence && item.fileId && <Button className="justify-self-start" variant="outline" onClick={async () => { setError(''); try {
        await downloadPrivate(`/admin/payments/${item.id}/receipt`);
    }
    catch (e) {
        setError(e instanceof Error ? e.message : p.unavailable);
    } }}>{p.receipt}</Button>}
  {(error || write.error) && <p role="alert" className="text-destructive">{error || write.error?.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
  {actor.paymentDecision && actor.paymentEvidence && ['auto_check', 'submitted', 'needs_review'].includes(item.status) && <PaymentDecision locale={locale} item={item} busy={write.isPending} onDecision={value => write.mutate({ path: `/admin/payments/${item.id}/decision`, method: 'POST', value })}/>}
 </Card></section>;
}
