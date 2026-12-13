'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { MediaView } from '@/features/roadmaps/components/media-view';
import { AttachmentsEditor } from '@/features/roadmaps/components/editor-controls';
import type { Attachment } from '@/features/roadmaps/types';
import { mediaMessages } from '@/i18n/media';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { workspaceMessages } from '@/i18n/workspace';
import { api } from '@/lib/api/client';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { adminMessages } from '../messages';
import { adminUi } from '../ui-messages';
import { formMessages } from '../form-messages';
import { RecordPicker } from './record-picker';
import { ConfirmAction } from './confirm-action';
type Entry = {
    kind: 'guide' | 'help';
    slug: string;
    title: string;
    locale: Locale;
    state: string;
    revision: number;
};
type Step = {
    title: string;
    instructions: string;
    field?: string;
    example?: string;
    url?: string;
    media?:Attachment[];
};
export type Content = {
    slug?: string;
    title?: string;
    locale?: Locale;
    level?: 'free' | 'premium';
    cycleId?: string | null;
    cycleTitle?:string;
    sources?: string[];
    steps?: Step[];
    answer?: string;
    keywords?: string;
    state?: string;
};
export function ContentEditor({ locale, canPublish, canEdit, kind, initialContent }: {
    locale: Locale;
    canPublish: boolean;
    canEdit: boolean;
    kind: 'guide' | 'help';
    initialContent?: Content;
}) {
    const actor=useAdminAccount();
    const p = portal[locale], a = adminMessages[locale], am = locale === 'am';
    const loaded = initialContent ?? {}, f=formMessages[locale],t = adminUi[locale], router = useRouter(), client = useQueryClient();
    const base = `/${locale}/admin/content/${kind === 'guide' ? 'guides' : 'help'}`;
    const [mediaByStep,setMediaByStep]=useState<Attachment[][]>(()=>loaded.steps?.map(s=>s.media??[])??[]);
    const [steps, setSteps] = useState(loaded.steps?.length ?? 1), [preview, setPreview] = useState<Content>();
    const [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [failed, setFailed] = useState(false);
    async function act(action: () => Promise<void>) {
        if (busy)
            return;
        setBusy(true);
        setNotice('');
        setFailed(false);
        try {
            await action();
            await client.invalidateQueries();
            router.refresh();
            setNotice(p.saved);
        }
        catch (e) {
            setFailed(true);
            setNotice(e instanceof Error ? e.message : p.unavailable);
        }
        finally {
            setBusy(false);
        }
    }
    return <div className="grid gap-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><Button asChild variant="ghost"><Link href={base}>{t.back}</Link></Button><h1 className="text-2xl font-semibold">{loaded.title ?? t.add + ' ' + (kind === 'guide' ? t.guides : t.help)}</h1>
  {kind==='guide'&&loaded.slug&&<Button asChild variant="outline"><Link href={`${base}/${loaded.slug}~${loaded.locale??locale}/media`}>{mediaMessages[locale].media}</Link></Button>}
  {loaded.slug && <Button asChild variant="outline"><Link href={`${base}/${loaded.slug}~${loaded.locale ?? locale}/history`}>{t.history}</Link></Button>}</div>
  <Card className="gap-4 p-6">
   <form className="grid gap-4" onSubmit={event => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const value = (name: string) => String(form.get(name) ?? '').trim();
            const content: Content = { ...(loaded.slug?{slug:loaded.slug}:{}), title: value('title'), locale: value('locale') as Locale };
            if (kind === 'guide')
                Object.assign(content, {
                    level: value('level'), cycleId: value('cycleId') || null, sources: value('sources').split('\n').map(x => x.trim()).filter(Boolean),
                    steps: Array.from({ length: steps }, (_, i) => ({
                        media:mediaByStep[i]??[],title: value('title-' + i), instructions: value('instructions-' + i), field: value('field-' + i) || undefined, example: value('example-' + i) || undefined, url: value('url-' + i) || undefined
                    }))
                });
            else
                Object.assign(content, { answer: value('answer'), keywords: value('keywords') });
            const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ?? 'draft';
            if (action === 'preview') {
                setPreview(content);
                return;
            }
            void act(async () => {
                const result=await api<{slug:string;locale:Locale}>(action==='publish'?'/admin/'+(kind==='guide'?'guides':'help'):loaded.slug?'/admin/content/draft':'/admin/content/drafts',{method:action==='publish'||!loaded.slug?'POST':'PUT',body:JSON.stringify(action==='publish'?content:{kind,content})});
                router.replace(`${base}/${result.slug??loaded.slug}~${result.locale??content.locale}`);
            });
        }}>
    <fieldset disabled={!canEdit && !canPublish} className="grid gap-4"><div className="grid gap-3 sm:grid-cols-2">
     <Label className="label">{workspaceMessages[locale].language}<FormSelect name="locale" defaultValue={loaded.locale ?? locale}><FormSelectOption value="en">English</FormSelectOption><FormSelectOption value="am">አማርኛ</FormSelectOption></FormSelect></Label>
    </div>
    <Label className="label">{a.title}<Input name="title" required minLength={3} maxLength={150} defaultValue={loaded.title}/></Label>
    {kind === 'guide' ? <>
     <Label className="label">{p.billing}<FormSelect name="level" defaultValue={loaded.level ?? 'free'}><FormSelectOption value="free">{p.free}</FormSelectOption><FormSelectOption value="premium">{p.premium}</FormSelectOption></FormSelect></Label>
<div className="grid gap-2"><Label>{f.linkedScholarship}</Label><RecordPicker locale={locale} endpoint="/admin/scholarships/list" name="cycleId" emptyLabel={f.noScholarship} initial={loaded.cycleId?{id:loaded.cycleId,label:loaded.cycleTitle??f.linkedScholarship}:undefined}/></div>
     <Label className="label">{p.source}<Textarea name="sources" defaultValue={loaded.sources?.join('\n')} rows={2}/></Label>
     {Array.from({ length: steps }, (_, i) => <fieldset key={i} className="grid gap-3 rounded-xl bg-secondary/40 p-4">
      <legend className="font-semibold">{workspaceMessages[locale].step} {i + 1}</legend>
      <Label className="label">{a.title}<Input name={'title-' + i} required maxLength={160} defaultValue={loaded.steps?.[i]?.title}/></Label>
      <Label className="label">{workspaceMessages[locale].instructions}<Textarea name={'instructions-' + i} required rows={3} maxLength={2500} defaultValue={loaded.steps?.[i]?.instructions}/></Label>
      <Label className="label">{workspaceMessages[locale].applicationField}<Input name={'field-' + i} maxLength={120} defaultValue={loaded.steps?.[i]?.field}/></Label>
      <Label className="label">{workspaceMessages[locale].exampleOrTemplate}<Textarea name={'example-' + i} maxLength={2000} rows={3} defaultValue={loaded.steps?.[i]?.example}/></Label>
      <Label className="label">{p.source}<Input name={'url-' + i} type="url" defaultValue={loaded.steps?.[i]?.url}/></Label>
     {loaded.slug?<AttachmentsEditor locale={locale} endpoint={`/admin/content/guide/${loaded.slug}/${loaded.locale??locale}/media/list?status=ready`} value={mediaByStep[i]??[]} onChange={value=>setMediaByStep(previous=>{const next=[...previous];next[i]=value;return next;})}/>:<p className="text-sm text-muted-foreground">{mediaMessages[locale].saveFirst}</p>}
     </fieldset>)}
     <div className="flex gap-2"><Button variant="outline" type="button" disabled={steps >= 20} onClick={() => setSteps(steps + 1)}>{workspaceMessages[locale].addStep}</Button>
      <Button variant="ghost" type="button" disabled={steps <= 1} onClick={() => setSteps(steps - 1)}>{workspaceMessages[locale].removeLastStep}</Button></div>
    </> : <>
     <Label className="label">{workspaceMessages[locale].answer}<Textarea name="answer" required minLength={10} maxLength={2000} rows={5} defaultValue={loaded.answer}/></Label>
     <Label className="label">{workspaceMessages[locale].searchKeywords}<Input name="keywords" maxLength={400} defaultValue={loaded.keywords}/></Label>
    </>}
    <div className="flex flex-wrap gap-2">
     <Button disabled={busy || !canEdit} value="draft">{workspaceMessages[locale].saveDraft}</Button>
     <Button variant="outline" value="preview">{workspaceMessages[locale].preview}</Button>
     {canPublish && <Button variant="outline" value="publish" disabled={busy}>{a.publish}</Button>}
     {canPublish && loaded.slug && <Button type="button" variant="ghost" disabled={busy} onClick={() => void act(async () => {
                await api('/admin/content/archive', { method: 'POST', body: JSON.stringify({ kind, slug: loaded.slug, locale: loaded.locale ?? locale }) });
            })}>{a.archived}</Button>}
    </div>
    </fieldset>
   </form>
   {canPublish && loaded.slug && <ConfirmAction locale={locale} label={t.delete} disabled={busy} onConfirm={() => void act(async () => { await api('/admin/content/item?' + new URLSearchParams({ kind, slug: loaded.slug!, locale: loaded.locale ?? locale }), { method: 'DELETE' }); router.replace(base); })}/>}
   {notice && <p role={failed ? 'alert' : 'status'} className={failed ? 'text-destructive' : 'text-primary'}>{notice}</p>}
   {preview && <article className="rounded-xl bg-secondary p-5"><h2 className="text-2xl font-semibold">{preview.title}</h2>
    {kind === 'help' ? <p className="mt-3 whitespace-pre-wrap">{preview.answer}</p> : preview.steps?.map((step, i) => <section className="mt-4" key={i}>
     <h3 className="font-semibold">{step.title}</h3><p className="whitespace-pre-wrap">{step.instructions}</p>{step.example && <blockquote className="mt-2 whitespace-pre-wrap">{step.example}</blockquote>}
     {step.media?.map(m=><MediaView key={m.mediaId} locale={locale} user={actor.id} attachment={m} path={`/admin/content/guide/${loaded.slug}/${loaded.locale??locale}/media/${m.mediaId}/playback`}/>)}
    </section>)}
   </article>}
  </Card>
 </div>;
}
