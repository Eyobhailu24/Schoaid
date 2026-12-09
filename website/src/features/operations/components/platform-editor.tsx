'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { ConfirmAction } from '@/features/admin/components/confirm-action';
import { useAdminMutation } from '@/features/admin/hooks/use-admin-mutation';
import { assistantMessages } from '@/i18n/assistant';
import { adminUi } from '@/features/admin/ui-messages';
import type { Locale } from '@/i18n/messages';
export type PlatformEntry={id:string;locale:Locale;title:string;body:string;keywords:string;destination:string;version:number;revision:number;state:string};
export function PlatformEditor({locale,item,destinations}:{locale:Locale;item?:PlatformEntry;destinations:string[]}){
 const t=assistantMessages[locale],labels=adminUi[locale],actor=useAdminAccount(),write=useAdminMutation(),router=useRouter(),[dirty,setDirty]=useState(false),base=`/${locale}/admin/knowledge/platform`;
 const canEdit=actor.manageKnowledge;
 return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={base}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item?.title??t.new}</h1><p className="text-sm text-muted-foreground">{t.draftHelp}</p>{write.error&&<p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess&&<p role="status" className="text-primary">{labels.saved}</p>}
 <Card className="gap-5 p-5"><form className="grid gap-4" onChange={()=>setDirty(true)} onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);write.mutate({path:'/admin/knowledge/platform'+(item?'/'+item.id:''),method:item?'PUT':'POST',value:{locale:data.get('locale'),title:data.get('title'),body:data.get('body'),keywords:data.get('keywords'),destination:data.get('destination'),...(item?{version:item.version}:{})}},{onSuccess:result=>{setDirty(false);if(!item&&result.id)router.replace(base+'/'+result.id);}});}}>
 <div className="grid gap-4 sm:grid-cols-2"><Label className="grid gap-2">{t.titleLabel}<Input name="title" required minLength={3} maxLength={160} defaultValue={item?.title} disabled={!canEdit}/></Label><Label className="grid gap-2">{t.locale}{item?<><p className="py-3 font-medium">{item.locale==='en'?'English':'አማርኛ'}</p><Input type="hidden" name="locale" value={item.locale}/></>:<FormSelect name="locale" defaultValue={locale} disabled={!canEdit}><FormSelectOption value="en">English</FormSelectOption><FormSelectOption value="am">አማርኛ</FormSelectOption></FormSelect>}</Label></div>
 <Label className="grid gap-2">{t.body}<Textarea name="body" required minLength={10} maxLength={5000} rows={10} defaultValue={item?.body} disabled={!canEdit}/></Label><Label className="grid gap-2">{t.keywords}<Textarea name="keywords" maxLength={1200} rows={2} defaultValue={item?.keywords} disabled={!canEdit}/></Label><Label className="grid gap-2">{t.destination}<FormSelect name="destination" defaultValue={item?.destination??'help'} disabled={!canEdit} onValueChange={()=>setDirty(true)}>{destinations.map(value=><FormSelectOption key={value} value={value}>{t.destinations[value as keyof typeof t.destinations]}</FormSelectOption>)}</FormSelect></Label>
 {canEdit&&<Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button>}
 </form>
 {item&&<div className="flex flex-wrap items-center gap-3 border-t border-input/50 pt-4"><p className="mr-auto text-sm text-muted-foreground">{labels[item.state as keyof typeof labels]??item.state} · {t.version} {new Intl.NumberFormat(locale).format(item.revision)}</p>{canEdit&&<><Button disabled={write.isPending||dirty} onClick={()=>write.mutate({path:`/admin/knowledge/platform/${item.id}/publish`,method:'POST',value:{version:item.version}})}>{t.publish}</Button>{item.state!=='archived'&&<ConfirmAction locale={locale} label={t.archive} description={t.confirm} disabled={write.isPending||dirty} onConfirm={()=>write.mutate({path:`/admin/knowledge/platform/${item.id}/archive`,method:'POST',value:{version:item.version}})}/>}<ConfirmAction locale={locale} label={t.delete} description={t.confirm} disabled={write.isPending||dirty} onConfirm={()=>write.mutate({path:`/admin/knowledge/platform/${item.id}/delete`,method:'POST',value:{version:item.version}},{onSuccess:()=>router.replace(base)})}/></>}</div>}
 </Card></section>;
}
