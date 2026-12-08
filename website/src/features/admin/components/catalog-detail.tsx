'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminMessages } from '../messages';
import type { EditorialItem } from '../types';
import { adminUi } from '../ui-messages';
import { ConfirmAction } from './confirm-action';
import { DraftForm } from './draft-form';
export function CatalogDetail({ locale, item }: {
    locale: Locale;
    item?: EditorialItem;
}) {
    const actor = useAdminAccount(), t = adminUi[locale], m = adminMessages[locale], write = useAdminMutation(), router = useRouter(), [verified, setVerified] = useState(false), base = `/${locale}/admin/catalog`;
    const edit = item?.pending ? { ...item, ...item.pending, translations: { en: item.pending.en, am: item.pending.am } } : item;
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={base}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item?.translations[locale]?.title ?? item?.translations.en.title ?? m.newDraft}</h1>
  {write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
  {item && <Card className="gap-3 p-6"><p className="text-sm text-muted-foreground">{item.providerName} · {item.cycle} · {m[item.state]}</p><p>{item.translations[locale]?.summary ?? item.translations.en.summary}</p><a className="text-primary underline" href={item.officialUrl} target="_blank" rel="noreferrer">{m.source}</a>
   {actor.publish && <div className="flex flex-wrap gap-3">
    {item.state !== 'archived' ? <ConfirmAction locale={locale} label={t.archive} disabled={write.isPending} onConfirm={() => write.mutate({ path: `/admin/scholarships/${item.id}/archive`, method: 'POST' })}/> : <Button variant="outline" disabled={write.isPending} onClick={() => write.mutate({ path: `/admin/scholarships/${item.id}/restore`, method: 'POST' })}>{t.restore}</Button>}
    {(item.state === 'draft' || item.pending) && <><Label className="flex items-center gap-2"><Checkbox checked={verified} onCheckedChange={v => setVerified(v === true)}/>{m.verify}</Label><Button disabled={!verified || write.isPending} onClick={() => write.mutate({ path: `/admin/scholarships/${item.id}/publish`, method: 'POST', value: { verified: true } }, { onSuccess: () => setVerified(false) })}>{t.publish}</Button></>}
   </div>}
   {item.state === 'draft' && actor.edit && <ConfirmAction locale={locale} label={t.delete} disabled={write.isPending} onConfirm={() => write.mutate({ path: `/admin/scholarships/${item.id}`, method: 'DELETE' }, { onSuccess: () => router.replace(base) })}/>}
  </Card>}
  {actor.edit && item?.state !== 'archived' && <DraftForm key={`${item?.id}-${item?.revision}-${JSON.stringify(item?.pending)}`} locale={locale} item={edit} busy={write.isPending} onClose={() => router.push(base)} onSave={draft => write.mutate({ path: '/admin/scholarships' + (item ? '/' + item.id : ''), method: item ? 'PUT' : 'POST', value: draft }, { onSuccess: result => { if (!item && result.id)
            router.replace(base + '/' + result.id); } })}/>}
  {item?.state === 'published' && actor.publish && <Card className="gap-4 p-6"><h2 className="text-xl font-semibold">{m.deadline}</h2><form className="grid gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: `/admin/scholarships/${item.id}/deadline`, value: { date: data.get('date'), url: data.get('url'), verified: true } }); }}><Label className="grid gap-2">{m.deadline}<Input name="date" type="date" required defaultValue={item.deadline}/></Label><Label className="grid gap-2">{m.source}<Input name="url" type="url" required defaultValue={item.officialUrl}/></Label><Label className="flex items-center gap-2"><Checkbox required/>{m.verify}</Label><Button disabled={write.isPending}>{t.save}</Button></form></Card>}
 </section>;
}
