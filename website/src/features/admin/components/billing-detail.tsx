'use client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/messages';
import { workspaceMessages } from '@/i18n/workspace';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminUi } from '../ui-messages';
import { ConfirmAction } from './confirm-action';
import { BillingOfferForm } from './billing-offer-form';
import { RecordPicker } from './record-picker';
export type BillingItem = {
    id: string;
    code?: string;
    planCode?: string;
    planName?:string;
    name?: string;
    features?: string[];
    market?: string | null;
    currency?: string;
    provider?: string;
    amount?: string;
    months?: number;
    providerRef?: string | null;
    active?: boolean;
    ref?: string;
    kind?: string;
    note?: string;
    customer?: string;
    reason?: string;
    status?: string;
    resolution?: string;
};
export function BillingDetail({ locale, kind, item }: {
    locale: Locale;
    kind: 'plans' | 'prices' | 'adjustments' | 'reconciliation';
    item?: BillingItem;
}) {
    const t = adminUi[locale], w = workspaceMessages[locale], write = useAdminMutation(), router = useRouter(), base = `/${locale}/admin/billing/${kind}`;
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={base}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item?.name ?? item?.ref ?? t.add + ' ' + t[kind]}</h1>
  {write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
  <Card className="gap-4 p-6">
   {kind==='plans'||kind==='prices'?<BillingOfferForm locale={locale} kind={kind} item={item}/> : kind === 'adjustments' ? !item ? <form className="grid gap-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: '/admin/billing/adjustments', method: 'POST', value: {
                orderId: data.get('orderId'), kind: data.get('kind'), reference: data.get('reference'), note: data.get('note'), confirmed: data.has('confirmed')
            } }, { onSuccess: () => router.replace(base) }); }}>
    <p className="text-sm text-muted-foreground">{w.useTheMerchantRecordForMoneyAlreadyReturnedOrReversedRecordingItR}</p><div className="grid gap-2"><Label>{w.payment}</Label><RecordPicker locale={locale} endpoint="/admin/billing/orders/list" name="orderId" required/></div>
    <Label className="grid gap-2">{t.kind}<FormSelect name="kind"><FormSelectOption value="refund">{w.refund}</FormSelectOption><FormSelectOption value="reversal">{w.reversal}</FormSelectOption></FormSelect></Label>
    <Label className="grid gap-2">{t.ref}<Input name="reference" required minLength={5} maxLength={160}/></Label><Label className="grid gap-2">{t.description}<Textarea name="note" required minLength={8} maxLength={800}/></Label><Label className="flex items-center gap-2"><Checkbox name="confirmed" required/>{w.confirmedInMerchantRecords}</Label><Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button>
   </form> : <dl className="grid gap-3">{(['ref', 'kind', 'customer', 'amount', 'currency', 'note'] as const).map(key => <div key={key}><dt className="text-sm text-muted-foreground">{key === 'note' ? t.description : t[key]}</dt><dd>{item[key]}</dd></div>)}</dl> : <><p>{item?.reason}</p><p className="text-muted-foreground">{item?.status}</p>{item?.status === 'open' ? <form className="grid gap-4" onSubmit={event => { event.preventDefault(); write.mutate({ path: '/admin/billing/reconciliation/' + item.id, method: 'POST', value: { resolution: new FormData(event.currentTarget).get('resolution') } }); }}><Label className="grid gap-2">{t.description}<Textarea name="resolution" required minLength={8} maxLength={1000}/></Label><Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button></form> : <p className="whitespace-pre-wrap">{item?.resolution}</p>}</>}
  </Card>
 </section>;
}
