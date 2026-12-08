'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Review } from '@/features/reviews/types';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { downloadPrivate } from '@/lib/api/upload';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import { adminUi } from '../ui-messages';
import { ConfirmAction } from './confirm-action';
import { RecordPicker } from './record-picker';
export function ReviewDetail({ locale, item }: {
    locale: Locale;
    item: Review & {
        assignedName?: string;
    };
}) {
    const actor = useAdminAccount(), t = adminUi[locale], p = portal[locale], router = useRouter(), write = useAdminMutation(), [error, setError] = useState('');
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={`/${locale}/admin/reviews`}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item.student} · {item.kind === 'document' ? p.document : p.essay}</h1>
  <Card className="gap-4 p-6"><p className="text-muted-foreground">{item.status.replaceAll('_', ' ')}</p><p className="whitespace-pre-wrap">{item.notes}</p>{item.feedback && <p className="whitespace-pre-wrap rounded-xl bg-secondary p-4">{item.feedback}</p>}
   {actor.reviewFiles && item.fileId && <Button variant="outline" className="justify-self-start" onClick={async () => { setError(''); try {
        await downloadPrivate(`/admin/reviews/${item.id}/file`);
    }
    catch (e) {
        setError(e instanceof Error ? e.message : p.unavailable);
    } }}>{p.file}</Button>}
   {(error || write.error) && <p role="alert" className="text-destructive">{error || write.error?.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
   {actor.manageReviews ? <form key={JSON.stringify(item)} className="grid gap-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: `/admin/reviews/${item.id}`, method: 'PATCH', value: { assignedTo: String(data.get('assignedTo')).trim() || null, status: data.get('status'), feedback: String(data.get('feedback')).trim() || null } }); }}>
    <div className="grid gap-2"><Label>{t.assignee}</Label><RecordPicker locale={locale} endpoint="/admin/reviews/reviewers" name="assignedTo" initial={item.assignedTo ? { id: item.assignedTo, label: item.assignedName ?? item.assignedTo } : undefined}/></div><Label className="grid gap-2">{t.status}<FormSelect name="status" defaultValue={item.status}><FormSelectOption value="submitted">{t.review}</FormSelectOption><FormSelectOption value="in_review">{t.inReview}</FormSelectOption><FormSelectOption value="completed">{t.resolved}</FormSelectOption></FormSelect></Label>
    <Label className="grid gap-2">{t.feedback}<Textarea name="feedback" defaultValue={item.feedback ?? ''} minLength={6} maxLength={5000} rows={6}/></Label><div className="flex flex-wrap gap-2"><Button disabled={write.isPending}>{t.save}</Button><ConfirmAction locale={locale} label={t.delete} disabled={write.isPending} onConfirm={() => write.mutate({ path: `/admin/reviews/${item.id}`, method: 'DELETE' }, { onSuccess: () => router.replace(`/${locale}/admin/reviews`) })}/></div>
   </form> : actor.reviewRespond && item.status !== 'completed' && <form className="grid gap-4" onSubmit={event => { event.preventDefault(); write.mutate({ path: `/admin/reviews/${item.id}/respond`, method: 'POST', value: { feedback: new FormData(event.currentTarget).get('feedback') } }); }}><Label className="grid gap-2">{t.feedback}<Textarea name="feedback" required minLength={6} maxLength={5000} rows={6}/></Label><Button disabled={write.isPending}>{t.save}</Button></form>}
  </Card>
 </section>;
}
