'use client';
import { PageNavigation } from '@/components/page-navigation';
import { Button } from '@/components/ui/button';
import { Card } from "@/components/ui/card";
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { api } from '@/lib/api/client';
import { uploadPrivate } from '@/lib/api/upload';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { CreditCard,Receipt,Smartphone } from 'lucide-react';
import { useRef,useState } from 'react';
import { price,type Billing,type PaymentOrder,type Plans } from '../types';
import { storeBillingMessages } from '@/i18n/store-billing';
export function BillingPanel({ locale, plans, initial, returning, userId }: {
    locale: Locale;
    userId: string;
    plans: Plans;
    initial: Billing;
    returning?: string;
}) {
    const p = portal[locale];
    const store=storeBillingMessages[locale];
    const client=useQueryClient();
    const { data } = useQuery({ queryKey: ['billing',userId,initial.orders.page], queryFn: ({signal}) => api<Billing>('/billing?page='+initial.orders.page,{signal}), initialData: initial, staleTime:15000 });
    const [priceCode, setPriceCode] = useState('');
    const regional = plans.regional?.find(row => row.code === priceCode);
    const [manual, setManual] = useState<{
        id: string;
        ref: string;
        amount: number;
    }>();
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failed, setFailed] = useState(false);
    const keys = useRef<Partial<Record<'direct' | 'manual', string>>>({});
    const term = (months: number) => locale === 'am' ? `${months} ወር` : `${months} ${months === 1 ? 'month' : 'months'}`;
    async function act(action: () => Promise<void>) {
        if (busy)
            return;
        setBusy(true);
        setMessage('');
        setFailed(false);
        try {
            await action();
            await client.invalidateQueries({queryKey:['billing',userId]});
        }
        catch (error) {
            setFailed(true);
            setMessage(error instanceof Error ? error.message : p.unavailable);
        }
        finally {
            setBusy(false);
        }
    }
    async function card(portalMode: boolean) {
        const returnUrl = new URL(`/${locale}/billing`, window.location.origin).href;
        const response = await fetch(`/api/auth/subscription/${portalMode ? 'billing-portal' : 'upgrade'}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(portalMode ? { returnUrl } : {
                plan: regional?.provider === 'stripe' ? 'premium-' + regional.code : 'premium', successUrl: returnUrl, cancelUrl: returnUrl, returnUrl
            }),
        });
        const data = await response.json();
        if (!response.ok || !data.url)
            throw new Error(data.message || p.unavailable);
        window.location.assign(data.url);
    }
    async function start(channel: 'direct' | 'manual') {
        const key = keys.current[channel] ??= crypto.randomUUID();
        const order = await api<{
            id: string;
            ref: string;
            amount: number;
            url: string | null;
        }>('/billing/orders', {
            method: 'POST', body: JSON.stringify({
                key, channel, locale, priceCode: regional?.provider === 'telebirr' ? regional.code : undefined
            }),
        });
        if (order.url) {
            window.location.assign(order.url);
            return;
        }
        setManual(order);
        delete keys.current[channel];
    }
    function openProof(order: PaymentOrder) { setManual({ id: order.id, ref: order.ref, amount: Number(order.amount) }); }
    return <div className="grid gap-4">
    {data.storeSubscriptions?.filter(item=>item.active&&new Date(item.endsAt).getTime()>Date.now()).map(item=><Card key={item.id} className="grid gap-3 p-5"><h2 className="text-lg font-semibold">{store.title} · {store[item.provider]}</h2><p className="hint">{store.help}</p><p className="hint">{item.autoRenew?store.renewing:store.cancelled} · {store.until}: {new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(new Date(item.endsAt))}</p><Button asChild variant="outline" className="justify-self-start"><a href={item.provider==='apple'?'https://apps.apple.com/account/subscriptions':'https://play.google.com/store/account/subscriptions'} target="_blank" rel="noreferrer">{store.manage}</a></Button></Card>)}
    {!!plans.regional?.length && <Card className="max-w-xl p-5"><Label className="label">{locale === 'am' ? 'የክፍያ ምርጫ' : 'Region and currency'}
      <FormSelect value={priceCode} onValueChange={value => { setPriceCode(value); keys.current = {}; }}>
       <FormSelectOption value="">{locale === 'am' ? 'መደበኛ ዋጋ' : 'Default price'}</FormSelectOption>
       {plans.regional.map(row => <FormSelectOption value={row.code} key={row.code}>{row.planName ?? 'Premium'} ? {row.market ?? 'International'} · {price(Number(row.amount), row.currency, locale)} / {term(row.months)}</FormSelectOption>)}
      </FormSelect></Label>
      {regional && <p className="hint">{regional.provider === 'stripe' ? p.card : p.direct}</p>}
    </Card>}
    {returning && <Card asChild><div className="panel flex items-center justify-between gap-3"><p className="break-all font-medium">{p.order} {returning}</p>
      <Button disabled={busy} onClick={() => void act(async () => { const result = await api<{
            status: string;
        }>(`/billing/reconcile/${returning}`, { method: 'POST' }); setMessage(result.status); })}>{p.confirm}</Button></div></Card>}
    <section className="grid gap-3 md:grid-cols-3">
      {[
            {
                title: p.card, icon: CreditCard, enabled: (!!plans.stripe && (!regional || regional.provider === 'stripe')) || data.subscriptions.length > 0, action: () => card(data.subscriptions.length > 0), detail: regional?.provider === 'stripe' ? `${price(Number(regional.amount), regional.currency, locale)} / ${term(regional.months)}` : plans.stripe && `${price(plans.stripe.amount, plans.stripe.currency, locale)} / ${term(plans.stripe.months)}`, button: data.subscriptions.length ? p.manage : p.continue
            },
            {
                title: p.direct, icon: Smartphone, enabled: plans.direct && (!regional || regional.provider === 'telebirr'), action: () => start('direct'), detail: regional?.provider === 'telebirr' ? `${price(Number(regional.amount), regional.currency, locale)} / ${term(regional.months)}` : plans.telebirr && `${price(plans.telebirr.amount, 'ETB', locale)} / ${term(plans.telebirr.months)}`, button: p.continue
            },
            {
                title: p.manual, icon: Receipt, enabled: plans.manual && (!regional || regional.provider === 'telebirr'), action: () => start('manual'), detail: regional?.provider === 'telebirr' ? `${price(Number(regional.amount), regional.currency, locale)} / ${term(regional.months)}` : plans.telebirr && `${price(plans.telebirr.amount, 'ETB', locale)} / ${term(plans.telebirr.months)}`, button: p.continue
            },
        ].map(({ title, icon: Icon, enabled, action, detail, button }) => <Card asChild key={title}><article className="panel grid content-start gap-3" key={title}>
        <Icon size={22} className="text-brand" aria-hidden/><h2 className="text-lg font-semibold">{title}</h2>
        <p className="hint">{enabled ? detail : p.unavailable}</p>
        <Button variant="outline" disabled={busy || !enabled} onClick={() => void act(action)}>{button}</Button>
      </article></Card>)}
    </section>
    {message && <p className={failed ? 'text-destructive' : 'text-brand'} role={failed ? 'alert' : 'status'}>{message}</p>}
    {manual && <Card asChild><form className="panel grid max-w-xl gap-3" onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void act(async () => {
                    const reference = String(form.get('reference') ?? '').trim();
                    const file = form.get('receipt');
                    if (!reference && (!(file instanceof File) || !file.size))
                        throw new Error(`${p.reference} / ${p.receipt}`);
                    const uploaded = file instanceof File && file.size ? await uploadPrivate(file, 'payment_proof') : undefined;
                    await api(`/billing/orders/${manual.id}/proofs`, { method: 'POST', body: JSON.stringify({ reference: reference || undefined, fileId: uploaded?.id }) });
                    setManual(undefined);
                    setMessage(locale === 'am' ? 'ለግምገማ ቀርቧል።' : 'Submitted for review.');
                });
            }}>
      <h2 className="text-xl font-semibold">{p.manual}</h2>
      <p className="font-medium">{p.recipient} {plans.recipient} · {price(manual.amount, 'ETB', locale)}</p>
      <p className="hint">{p.order} {manual.ref}</p>
      <Label className="label">{p.reference}<Input className="field" name="reference" maxLength={100}/></Label>
      <Label className="label">{p.receipt}<Input className="field" name="receipt" type="file" accept="image/png,image/jpeg"/></Label>
      <Button type="submit" disabled={busy}>{p.submit}</Button>
    </form></Card>}
    <Card asChild><section className="panel grid gap-2">
      <h2 className="text-xl font-semibold">{locale === 'am' ? 'የክፍያ ታሪክ' : 'Payment history'}</h2>
      {!data.orders.items.length && <p className="hint">{p.empty}</p>}
      {data.orders.items.map(order => <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-transparent py-3">
        <div><p className="text-sm font-semibold">{price(Number(order.amount), order.currency, locale)} · {order.status === 'pending' ? (order.proofStatus?.replaceAll('_', ' ') ?? order.status) : order.status}</p>
          <p className="hint break-all">{order.ref}</p>
          {order.reviewReason && <p className="hint">{order.reviewReason}</p>}
        </div>
        {order.channel === 'manual' && order.status === 'pending' && new Date(order.expiresAt).getTime() > Date.now() &&
                (!order.proofStatus || order.proofStatus === 'needs_new_proof') && <Button variant="outline" onClick={() => openProof(order)}>{p.manual}</Button>}
      </div>)}
      <PageNavigation data={data.orders} locale={locale} path={`/${locale}/billing`} query={returning?new URLSearchParams({payment:returning}).toString():undefined}/>
    </section></Card>
  </div>;
}
