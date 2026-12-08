'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ConfirmAction } from '@/features/admin/components/confirm-action';
import { DraftForm } from '@/features/admin/components/draft-form';
import type { EditorialItem } from '@/features/admin/types';
import { useAdminMutation } from '@/features/admin/hooks/use-admin-mutation';
import type { Locale } from '@/i18n/messages';
import { operationsMessages } from '@/i18n/operations';
import { OperationCard,OperationFeedback,OperationFields } from './shared';
export type DiscoverySource={id:string;label:string;url:string;enabled:boolean;error?:string};
export type Candidate={id:string;title:string;url:string;evidence:string;status:string;source:string;cycleId?:string;draftId?:string;reviewedAt?:string;proposed:Record<string,string|null>};
export function SourceDetail({locale,item}:{locale:Locale;item?:DiscoverySource}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),write=useAdminMutation(),router=useRouter(),base=`/${locale}/admin/discovery/sources`;
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{item?.label??t.sources}</h1><p className="text-muted-foreground">{t.sourceHelp}</p>
 <OperationFeedback locale={locale} error={write.error} success={write.isSuccess}/><OperationCard>{actor.publish?<form className="grid gap-4" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);write.mutate({path:'/admin/discovery/sources'+(item?'/'+item.id:''),value:{label:data.get('label'),url:data.get('url'),enabled:data.has('enabled')}},{onSuccess:result=>{if(!item&&result.id)router.replace(base+'/'+result.id);}});}}>
 <Label className="grid gap-2">{t.label}<Input name="label" required minLength={2} maxLength={160} defaultValue={item?.label}/></Label>
 <Label className="grid gap-2">{t.url}<Input name="url" type="url" required maxLength={1000} defaultValue={item?.url}/></Label>
 <Label className="flex items-center gap-2"><Checkbox name="enabled" defaultChecked={item?.enabled??true}/>{t.enabled}</Label>
 <div className="flex flex-wrap gap-3"><Button disabled={write.isPending}>{t.save}</Button>{item&&<ConfirmAction locale={locale} label={t.delete} disabled={write.isPending} description={t.sourceHelp} onConfirm={()=>write.mutate({path:'/admin/discovery/sources/'+item.id,method:'DELETE'},{onSuccess:()=>router.replace(base)})}/>}</div>
 </form>:item&&<OperationFields locale={locale} item={item} fields={['label','url','enabled']}/>}</OperationCard>{item?.error&&<p role="alert" className="text-destructive">{item.error}</p>}</section>;
}
export function CandidateDetail({locale,item,linked}:{locale:Locale;item:Candidate;linked?:EditorialItem}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),write=useAdminMutation(),router=useRouter(),[editing,setEditing]=useState(false),base=`/${locale}/admin/discovery/candidates`;
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{item.title}</h1><OperationFeedback locale={locale} error={write.error} success={write.isSuccess}/>
 <OperationCard><OperationFields locale={locale} item={item} fields={['source','status','reviewedAt']}/><a href={item.url} target="_blank" rel="noreferrer" className="text-primary underline">{t.sourceLink}</a><h2 className="text-xl font-semibold">{t.evidence}</h2><p className="whitespace-pre-wrap break-words text-sm leading-7">{item.evidence}</p>
 {item.draftId&&<Button asChild className="self-start"><Link href={`/${locale}/admin/catalog/${item.draftId}`}>{t.openDraft}</Link></Button>}
 {item.status==='pending'&&actor.edit&&<div className="flex flex-wrap gap-3"><Button onClick={()=>setEditing(true)} disabled={write.isPending}>{t.createDraft}</Button><ConfirmAction locale={locale} label={t.dismiss} disabled={write.isPending} onConfirm={()=>write.mutate({path:`/admin/discovery/${item.id}/decision`,method:'POST',value:{}})}/></div>}
 {actor.publish&&item.status==='dismissed'&&<ConfirmAction locale={locale} label={t.delete} disabled={write.isPending} onConfirm={()=>write.mutate({path:`/admin/discovery/candidates/${item.id}`,method:'DELETE'},{onSuccess:()=>router.replace(base)})}/>}
 </OperationCard>
 {editing&&item.status==='pending'&&actor.edit&&<><p className="text-muted-foreground">{t.reviewHelp}</p><DraftForm locale={locale} item={linked} prefill={{title:item.proposed.title??item.title,officialUrl:item.url,deadline:item.proposed.deadline??undefined,opensOn:item.proposed.opensOn??undefined,eligibility:item.proposed.eligibility??undefined,fundingDetails:item.proposed.fundingDetails??undefined}} busy={write.isPending} onClose={()=>setEditing(false)} onSave={draft=>write.mutate({path:`/admin/discovery/${item.id}/decision`,method:'POST',value:{draft}},{onSuccess:()=>setEditing(false)})}/></>}
 </section>;
}
