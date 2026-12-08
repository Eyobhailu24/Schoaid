'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { FormSelect, FormSelectOption } from "@/components/ui/form-select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { accountMessages } from '../messages';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { messages, type Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import type { locationOptions } from '../location-options';
import { saveStudyDetails,type StudyProfile } from '../api';
import { useAccountAction } from '../hooks/use-account-settings';
import { AccountFeedback } from './account-feedback';
export type { StudyProfile } from '../api';

const degrees=['secondary','bachelor','master','doctorate'] as const;
const exams=['IELTS','TOEFL','DUOLINGO','PTE','CAMBRIDGE'];

export function ProfileForm({locale,profile,options,userId}:{locale:Locale;profile:StudyProfile;userId:string;options:ReturnType<typeof locationOptions>}) {
 const p=portal[locale],m=messages[locale],t=accountMessages[locale];
 const {countries}=options;
 const [tests,setTests]=useState(profile.tests),save=useAccountAction(userId);
 return <Card asChild><form className="panel grid gap-6" onSubmit={event=>{
   event.preventDefault();if(save.isPending)return;const form=new FormData(event.currentTarget);
   const result={residence:String(form.get('residence')??'')||null,education:String(form.get('education')??'')||null,
     citizenships:[...new Set(String(form.get('citizenships')).split(',').map(code=>code.trim().toUpperCase()).filter(Boolean))],
     targets:form.getAll('targets').map(String),fields:String(form.get('fields')).split(',').map(value=>value.trim()).filter(Boolean),tests};
   save.mutate(()=>saveStudyDetails(result));
 }}>
   <h3 className="text-lg font-semibold">{t.education}</h3><div className="grid gap-4 sm:grid-cols-2">
     <Label className="label">{p.residence}<FormSelect className="field" name="residence" defaultValue={profile.residence??''}>
       <FormSelectOption value="">—</FormSelectOption>{countries.map(({code,name})=><FormSelectOption value={code} key={code}>{name}</FormSelectOption>)}</FormSelect></Label>
     <Label className="label">{p.citizenship}<Input className="field" name="citizenships" placeholder="ET, KE" defaultValue={profile.citizenships.join(', ')} aria-describedby="citizenship-hint"/></Label>
     <Label className="label">{p.education}<FormSelect className="field" name="education" defaultValue={profile.education??''}>
       <FormSelectOption value="">—</FormSelectOption>{degrees.map(value=><FormSelectOption key={value} value={value}>{value==='secondary'?t.secondary:m[value]}</FormSelectOption>)}</FormSelect></Label>
   </div>
   <p id="citizenship-hint" className="text-sm text-muted-foreground">{t.citizenshipHelp}</p>
   <fieldset className="grid gap-2"><legend className="font-semibold">{p.targets}</legend><div className="flex flex-wrap gap-4">
     {degrees.slice(1).filter(value=>value!=='secondary').map(value=><Label className="flex items-center gap-1.5" key={value}><Checkbox className="accent-brand" name="targets" value={value} defaultChecked={profile.targets.includes(value)}/>{m[value]}</Label>)}
   </div></fieldset>
   <Label className="label">{p.fields}<Input className="field" name="fields" placeholder={locale==='am'?'ምሳሌ፦ ምህንድስና፣ ሳይንስ':'Engineering, science'} defaultValue={profile.fields.join(', ')} maxLength={600} aria-describedby="fields-hint"/></Label><p id="fields-hint" className="text-sm text-muted-foreground">{t.fieldsHelp}</p>
   <fieldset className="grid gap-2 rounded-xl bg-secondary/40 p-4"><legend className="px-1 font-semibold">{p.tests}</legend>
     {tests.map((test,index)=><div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
       <FormSelect aria-label={p.tests} className="field" value={test.code} onValueChange={value=>setTests(tests.map((item,i)=>i===index?{...item,code:value}:item))}>
        {exams.map(code=><FormSelectOption value={code} key={code}>{code}</FormSelectOption>)}</FormSelect>
       <Input aria-label={t.score} className="field" type="number" min={0} max={250} step={0.1} required value={test.score} onChange={event=>setTests(tests.map((item,i)=>i===index?{...item,score:Number(event.target.value)}:item))}/>
       <Input aria-label={t.testDate} className="field" type="date" value={test.takenOn??''} onChange={event=>setTests(tests.map((item,i)=>i===index?{...item,takenOn:event.target.value||null}:item))}/>
       <Button variant="ghost" type="button" onClick={()=>setTests(tests.filter((_,i)=>i!==index))}>{t.removeTest}</Button>
     </div>)}
     {tests.length<10 && <Button className="w-fit" variant="outline" type="button" onClick={()=>setTests([...tests,{code:'IELTS',score:0,takenOn:null}])}>{t.addTest}</Button>}
   </fieldset>
   <AccountFeedback locale={locale} error={save.error} notice={save.isSuccess?t.saved:undefined}/>
   <div className="flex flex-wrap gap-2"><Button disabled={save.isPending}>{save.isPending?t.saving:t.saveStudy}</Button>
   </div>
 </form></Card>;
}
