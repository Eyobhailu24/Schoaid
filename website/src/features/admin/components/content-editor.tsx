'use client';
import { workspaceMessages } from '@/i18n/workspace';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { NativeSelect,NativeSelectOption } from '@/components/ui/native-select';
import { Tabs,TabsList,TabsTrigger } from '@/components/ui/tabs';
import { api } from '@/lib/api/client';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { adminMessages } from '../messages';

type Entry={kind:'guide'|'help';slug:string;title:string;locale:Locale;state:string;revision:number};
type Step={title:string;instructions:string;field?:string;example?:string;url?:string};
type Content={slug?:string;title?:string;locale?:Locale;level?:'free'|'premium';cycleId?:string|null;sources?:string[];steps?:Step[];answer?:string;keywords?:string;state?:string};
export function ContentEditor({locale,canPublish}:{locale:Locale;canPublish:boolean}){
 const p=portal[locale],a=adminMessages[locale],am=locale==='am';
 const [kind,setKind]=useState<'guide'|'help'>('guide'),[loaded,setLoaded]=useState<Content>({});
 const [steps,setSteps]=useState(1),[version,setVersion]=useState(0),[preview,setPreview]=useState<Content>();
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[failed,setFailed]=useState(false);
 const catalog=useQuery({queryKey:['content-editor'],queryFn:({signal})=>api<Entry[]>('/admin/content',{signal})});
 async function act(action:()=>Promise<void>){
  if(busy)return;setBusy(true);setNotice('');setFailed(false);
  try{await action();await catalog.refetch();setNotice(p.saved);}
  catch(e){setFailed(true);setNotice(e instanceof Error?e.message:p.unavailable);}finally{setBusy(false);}
 }
 return <div className="grid gap-4 xl:grid-cols-[260px_1fr]">
  <Card className="h-fit gap-3 p-4">
   <h2 className="font-semibold">{p.content}</h2>
   <Button variant="outline" onClick={()=>{setLoaded({});setSteps(1);setVersion(v=>v+1);setPreview(undefined);}}>{workspaceMessages[locale].createNew}</Button>
   <div className="max-h-[65vh] space-y-1 overflow-auto">{catalog.data?.map((entry,index)=><Button key={index} variant="ghost" disabled={busy}
    className="h-auto w-full justify-start whitespace-normal text-left" onClick={()=>void act(async()=>{
     const query=new URLSearchParams({kind:entry.kind,slug:entry.slug,locale:entry.locale,...(entry.revision?{revision:String(entry.revision)}:{})});
     const content=await api<Content>('/admin/content/item?'+query);
     setKind(entry.kind);setLoaded(content);setSteps(content.steps?.length??1);setVersion(v=>v+1);setPreview(undefined);
    })}><span><span className="block font-medium">{entry.title}</span><span className="hint">{entry.locale} · {entry.state} · {entry.revision}</span></span></Button>)}</div>
  </Card>
  <Card className="gap-4 p-6">
   <Tabs value={kind} onValueChange={value=>{setKind(value as typeof kind);setLoaded({});setSteps(1);setVersion(v=>v+1);setPreview(undefined);}}>
    <TabsList><TabsTrigger value="guide">{p.guides}</TabsTrigger><TabsTrigger value="help">{p.help}</TabsTrigger></TabsList>
   </Tabs>
   <form key={version} className="grid gap-4" onSubmit={event=>{
    event.preventDefault();const form=new FormData(event.currentTarget);const value=(name:string)=>String(form.get(name)??'').trim();
    const content:Content={slug:value('slug'),title:value('title'),locale:value('locale') as Locale};
    if(kind==='guide')Object.assign(content,{level:value('level'),cycleId:value('cycleId')||null,sources:value('sources').split('\n').map(x=>x.trim()).filter(Boolean),
      steps:Array.from({length:steps},(_,i)=>({title:value('title-'+i),instructions:value('instructions-'+i),field:value('field-'+i)||undefined,example:value('example-'+i)||undefined,url:value('url-'+i)||undefined}))});
    else Object.assign(content,{answer:value('answer'),keywords:value('keywords')});
    const action=(event.nativeEvent as SubmitEvent).submitter?.getAttribute('value')??'draft';
    if(action==='preview'){setPreview(content);return;}
    void act(async()=>{await api(action==='publish'?'/admin/'+(kind==='guide'?'guides':'help'):'/admin/content/draft',{
      method:action==='publish'?'POST':'PUT',body:JSON.stringify(action==='publish'?content:{kind,content})});});
   }}>
    <div className="grid gap-3 sm:grid-cols-2">
     <Label className="label">{a.slug}<Input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={loaded.slug}/></Label>
     <Label className="label">{workspaceMessages[locale].language}<NativeSelect name="locale" defaultValue={loaded.locale??locale}><NativeSelectOption value="en">English</NativeSelectOption><NativeSelectOption value="am">አማርኛ</NativeSelectOption></NativeSelect></Label>
    </div>
    <Label className="label">{a.title}<Input name="title" required minLength={3} maxLength={150} defaultValue={loaded.title}/></Label>
    {kind==='guide'?<>
     <Label className="label">{p.billing}<NativeSelect name="level" defaultValue={loaded.level??'free'}><NativeSelectOption value="free">{p.free}</NativeSelectOption><NativeSelectOption value="premium">{p.premium}</NativeSelectOption></NativeSelect></Label>
     <Label className="label">{workspaceMessages[locale].scholarshipCycleId}<Input name="cycleId" defaultValue={loaded.cycleId??''} placeholder={workspaceMessages[locale].optional}/></Label>
     <Label className="label">{p.source}<Textarea name="sources" defaultValue={loaded.sources?.join('\n')} rows={2}/></Label>
     {Array.from({length:steps},(_,i)=><fieldset key={i} className="grid gap-3 rounded-xl bg-secondary/40 p-4">
      <legend className="font-semibold">{workspaceMessages[locale].step} {i+1}</legend>
      <Label className="label">{a.title}<Input name={'title-'+i} required maxLength={160} defaultValue={loaded.steps?.[i]?.title}/></Label>
      <Label className="label">{workspaceMessages[locale].instructions}<Textarea name={'instructions-'+i} required rows={3} maxLength={2500} defaultValue={loaded.steps?.[i]?.instructions}/></Label>
      <Label className="label">{workspaceMessages[locale].applicationField}<Input name={'field-'+i} maxLength={120} defaultValue={loaded.steps?.[i]?.field}/></Label>
      <Label className="label">{workspaceMessages[locale].exampleOrTemplate}<Textarea name={'example-'+i} maxLength={2000} rows={3} defaultValue={loaded.steps?.[i]?.example}/></Label>
      <Label className="label">{p.source}<Input name={'url-'+i} type="url" defaultValue={loaded.steps?.[i]?.url}/></Label>
     </fieldset>)}
     <div className="flex gap-2"><Button variant="outline" type="button" disabled={steps>=20} onClick={()=>setSteps(steps+1)}>{workspaceMessages[locale].addStep}</Button>
      <Button variant="ghost" type="button" disabled={steps<=1} onClick={()=>setSteps(steps-1)}>{workspaceMessages[locale].removeLastStep}</Button></div>
    </>:<>
     <Label className="label">{workspaceMessages[locale].answer}<Textarea name="answer" required minLength={10} maxLength={2000} rows={5} defaultValue={loaded.answer}/></Label>
     <Label className="label">{workspaceMessages[locale].searchKeywords}<Input name="keywords" maxLength={400} defaultValue={loaded.keywords}/></Label>
    </>}
    <div className="flex flex-wrap gap-2">
     <Button disabled={busy} value="draft">{workspaceMessages[locale].saveDraft}</Button>
     <Button variant="outline" value="preview">{workspaceMessages[locale].preview}</Button>
     {canPublish&&<Button variant="outline" value="publish" disabled={busy}>{a.publish}</Button>}
     {canPublish&&loaded.slug&&<Button type="button" variant="ghost" disabled={busy} onClick={()=>void act(async()=>{
       await api('/admin/content/archive',{method:'POST',body:JSON.stringify({kind,slug:loaded.slug,locale:loaded.locale??locale})});
     })}>{a.archived}</Button>}
    </div>
   </form>
   {notice&&<p role={failed?'alert':'status'} className={failed?'text-destructive':'text-primary'}>{notice}</p>}
   {preview&&<article className="rounded-xl bg-secondary p-5"><h2 className="text-2xl font-semibold">{preview.title}</h2>
    {kind==='help'?<p className="mt-3 whitespace-pre-wrap">{preview.answer}</p>:preview.steps?.map((step,i)=><section className="mt-4" key={i}>
     <h3 className="font-semibold">{step.title}</h3><p className="whitespace-pre-wrap">{step.instructions}</p>{step.example&&<blockquote className="mt-2 whitespace-pre-wrap">{step.example}</blockquote>}
    </section>)}
   </article>}
  </Card>
 </div>;
}
