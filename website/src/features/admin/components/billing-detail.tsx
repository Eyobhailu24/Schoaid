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
import { RecordPicker } from './record-picker';
export type BillingItem = {
    id: string;
    code?: string;
    planCode?: string;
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
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={base}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item?.name ?? item?.code ?? item?.ref ?? t.add + ' ' + t[kind]}</h1>
  {write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
  <Card className="gap-4 p-6">
   {kind === 'plans' || kind === 'prices' ? <form key={JSON.stringify(item)} className="grid gap-4 sm:grid-cols-2" onSubmit={event => {
                event.preventDefault();
                const data = new FormData(event.currentTarget), value = (key: string) => String(data.get(key) ?? '').trim();
                const code = item?.code ?? value('code');
                const input = kind === 'plans' ? { code, name: value('name'), features: data.getAll('features') } : {
                    code, planCode: item?.planCode ?? value('planCode'), market: value('market') || null, currency: value('currency'), provider: value('provider'), amount: Number(value('amount')), months: Number(value('months')), providerRef: value('providerRef') || null, active: data.has('active')
                };
                write.mutate({ path: `/admin/billing/${kind}`, method: item ? 'PUT' : 'POST', value: input }, { onSuccess: () => { if (!item)
                        router.replace(base + '/' + encodeURIComponent(code)); } });
            }}>
    <Label className="grid gap-2">{t.code}<Input name="code" required readOnly={!!item} defaultValue={item?.code} pattern="[a-z][a-z0-9_-]{1,39}"/></Label>
    {kind === 'plans' ? <><Label className="grid gap-2">{t.name}<Input name="name" required minLength={2} maxLength={100} defaultValue={item?.name}/></Label><fieldset className="grid gap-3 sm:col-span-2"><legend className="mb-3 font-medium">{t.features}</legend>{['premium_guides', 'document_reviews', 'essay_reviews'].map(feature => <Label className="flex items-center gap-2" key={feature}><Checkbox name="features" value={feature} defaultChecked={item?.features?.includes(feature)}/>{feature === 'premium_guides' ? t.guides : feature === 'document_reviews' ? w.documents : w.essays}</Label>)}</fieldset></> : <>
     <div className="grid gap-2"><Label>{t.plans}</Label>{item ? <Input readOnly value={item.planCode ?? 'premium'}/> : <RecordPicker locale={locale} endpoint="/admin/billing/plans/list" name="planCode" required initial={{ id: 'premium', label: 'Premium' }}/>}</div>
     <Label className="grid gap-2">{t.market}<Input name="market" pattern="[A-Z]{2}" maxLength={2} defaultValue={item?.market ?? ''}/></Label>
     <Label className="grid gap-2">{t.currency}<Input name="currency" required pattern="[A-Z]{3}" readOnly={!!item} defaultValue={item?.currency}/></Label>
     <Label className="grid gap-2">{t.provider}<FormSelect name="provider" defaultValue={item?.provider ?? 'stripe'}><FormSelectOption value="stripe">Stripe</FormSelectOption><FormSelectOption value="telebirr">Telebirr</FormSelectOption></FormSelect></Label>
     <Label className="grid gap-2">{w.amountInMinorUnits}<Input name="amount" type="number" min={1} max={100000000} required readOnly={!!item} defaultValue={item?.amount}/></Label><Label className="grid gap-2">{t.months}<Input name="months" type="number" min={1} max={24} required readOnly={!!item} defaultValue={item?.months ?? 1}/></Label>
     <Label className="grid gap-2">{t.providerRef}<Input name="providerRef" readOnly={!!item} defaultValue={item?.providerRef ?? ''}/></Label><Label className="flex items-center gap-2"><Checkbox name="active" defaultChecked={item?.active ?? true}/>{t.active}</Label>
    </>}
    <div className="flex flex-wrap gap-2 sm:col-span-2"><Button disabled={write.isPending}>{t.save}</Button>{item && <ConfirmAction locale={locale} label={kind === 'prices' ? t.archive : t.delete} disabled={write.isPending} onConfirm={() => write.mutate({ path: `/admin/billing/${kind}/${encodeURIComponent(item.id)}`, method: 'DELETE' }, { onSuccess: () => router.replace(base) })}/>}</div>
   </form> : kind === 'adjustments' ? !item ? <form className="grid gap-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: '/admin/billing/adjustments', method: 'POST', value: {
                orderId: data.get('orderId'), kind: data.get('kind'), reference: data.get('reference'), note: data.get('note'), confirmed: data.has('confirmed')
            } }, { onSuccess: () => router.replace(base) }); }}>
    <p className="text-sm text-muted-foreground">{w.useTheMerchantRecordForMoneyAlreadyReturnedOrReversedRecordingItR}</p><div className="grid gap-2"><Label>{w.payment}</Label><RecordPicker locale={locale} endpoint="/admin/billing/orders/list" name="orderId" required/></div>
    <Label className="grid gap-2">{t.kind}<FormSelect name="kind"><FormSelectOption value="refund">{w.refund}</FormSelectOption><FormSelectOption value="reversal">{w.reversal}</FormSelectOption></FormSelect></Label>
    <Label className="grid gap-2">{t.ref}<Input name="reference" required minLength={5} maxLength={160}/></Label><Label className="grid gap-2">{t.description}<Textarea name="note" required minLength={8} maxLength={800}/></Label><Label className="flex items-center gap-2"><Checkbox name="confirmed" required/>{w.confirmedInMerchantRecords}</Label><Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button>
   </form> : <dl className="grid gap-3">{(['ref', 'kind', 'customer', 'amount', 'currency', 'note'] as const).map(key => <div key={key}><dt className="text-sm text-muted-foreground">{key === 'note' ? t.description : t[key]}</dt><dd>{item[key]}</dd></div>)}</dl> : <><p>{item?.reason}</p><p className="text-muted-foreground">{item?.status}</p>{item?.status === 'open' ? <form className="grid gap-4" onSubmit={event => { event.preventDefault(); write.mutate({ path: '/admin/billing/reconciliation/' + item.id, method: 'POST', value: { resolution: new FormData(event.currentTarget).get('resolution') } }); }}><Label className="grid gap-2">{t.description}<Textarea name="resolution" required minLength={8} maxLength={1000}/></Label><Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button></form> : <p className="whitespace-pre-wrap">{item?.resolution}</p>}</>}
  </Card>
 </section>;
}
