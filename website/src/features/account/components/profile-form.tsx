'use client';
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { messages, type Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import type { locationOptions } from '../location-options';
import { api } from '@/lib/api/client';

export type StudyProfile={locale:Locale;timeZone:string;residence:string|null;education:string|null;citizenships:string[];
 targets:string[];fields:string[];tests:{code:string;score:number;takenOn:string|null}[];reminders:boolean};
const degrees=['secondary','bachelor','master','doctorate'] as const;
const exams=['IELTS','TOEFL','DUOLINGO','PTE','CAMBRIDGE'];

export function ProfileForm({locale,profile,telegram,options}:{locale:Locale;profile:StudyProfile;telegram:boolean;options:ReturnType<typeof locationOptions>}) {
 const p=portal[locale],m=messages[locale];
 const {countries,timeZones}=options;
 const [tests,setTests]=useState(profile.tests); const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');const [failed,setFailed]=useState(false);
 return <Card asChild><form className="panel grid max-w-3xl gap-5" onSubmit={async event=>{
   event.preventDefault(); if (busy) return; setBusy(true);setFailed(false);setNotice('');
   const form=new FormData(event.currentTarget);
   try {
     const result={locale,timeZone:String(form.get('timeZone')),residence:form.get('residence')||null,education:form.get('education')||null,
       citizenships:[...new Set(String(form.get('citizenships')).split(',').map(code=>code.trim().toUpperCase()).filter(Boolean))],
       targets:form.getAll('targets'),fields:String(form.get('fields')).split(',').map(value=>value.trim()).filter(Boolean),
       reminders:form.has('reminders'),tests};
     await api('/profile',{method:'PUT',body:JSON.stringify(result)});setNotice(p.saved);
   } catch(e) {setFailed(true);setNotice(e instanceof Error?e.message:p.unavailable);}finally{setBusy(false);}
 }}>
   <div className="grid gap-3 sm:grid-cols-2">
     <Label className="label">{p.residence}<NativeSelect className="field" name="residence" defaultValue={profile.residence??''}>
       <NativeSelectOption value="">—</NativeSelectOption>{countries.map(({code,name})=><NativeSelectOption value={code} key={code}>{name}</NativeSelectOption>)}</NativeSelect></Label>
     <Label className="label">{p.citizenship}<Input className="field" name="citizenships" placeholder="ET, KE" defaultValue={profile.citizenships.join(', ')}/></Label>
     <Label className="label">{p.education}<NativeSelect className="field" name="education" defaultValue={profile.education??''}>
       <NativeSelectOption value="">—</NativeSelectOption>{degrees.map(value=><NativeSelectOption key={value} value={value}>{value==='secondary'?(locale==='am'?'ሁለተኛ ደረጃ':'Secondary school'):m[value]}</NativeSelectOption>)}</NativeSelect></Label>
     <Label className="label">{locale==='am'?'የሰዓት ክልል':'Time zone'}<Input className="field" name="timeZone" list="timezones" required defaultValue={profile.timeZone}/></Label>
     <datalist id="timezones">{timeZones.map(zone=><NativeSelectOption value={zone} key={zone}/>)}</datalist>
   </div>
   <fieldset className="grid gap-2"><legend className="font-semibold">{p.targets}</legend><div className="flex flex-wrap gap-4">
     {degrees.slice(1).filter(value=>value!=='secondary').map(value=><Label className="flex items-center gap-1.5" key={value}><Checkbox className="accent-brand" name="targets" value={value} defaultChecked={profile.targets.includes(value)}/>{m[value]}</Label>)}
   </div></fieldset>
   <Label className="label">{p.fields}<Input className="field" name="fields" placeholder={locale==='am'?'ምሳሌ፦ ምህንድስና፣ ሳይንስ':'Engineering, science'} defaultValue={profile.fields.join(', ')}/></Label>
   <fieldset className="grid gap-2"><legend className="font-semibold">{p.tests}</legend>
     {tests.map((test,index)=><div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
       <NativeSelect aria-label={p.tests} className="field" value={test.code} onChange={event=>setTests(tests.map((item,i)=>i===index?{...item,code:event.target.value}:item))}>
        {exams.map(code=><NativeSelectOption value={code} key={code}>{code}</NativeSelectOption>)}</NativeSelect>
       <Input aria-label={locale==='am'?'ውጤት':'Score'} className="field" type="number" min={0} max={250} step={0.1} required value={test.score} onChange={event=>setTests(tests.map((item,i)=>i===index?{...item,score:Number(event.target.value)}:item))}/>
       <Input aria-label={locale==='am'?'ቀን':'Test date'} className="field" type="date" value={test.takenOn??''} onChange={event=>setTests(tests.map((item,i)=>i===index?{...item,takenOn:event.target.value||null}:item))}/>
       <Button variant="ghost" type="button" onClick={()=>setTests(tests.filter((_,i)=>i!==index))}>{locale==='am'?'አስወግድ':'Remove'}</Button>
     </div>)}
     {tests.length<10 && <Button className="w-fit" variant="outline" type="button" onClick={()=>setTests([...tests,{code:'IELTS',score:0,takenOn:null}])}>{locale==='am'?'ፈተና ያክሉ':'Add a test'}</Button>}
   </fieldset>
   <Label className="flex items-center gap-2"><Checkbox name="reminders" className="accent-brand" defaultChecked={profile.reminders}/>{p.reminders}</Label>
   {notice && <p role={failed?'alert':'status'} className={failed?'text-destructive':'text-brand'}>{notice}</p>}
   <div className="flex flex-wrap gap-2"><Button disabled={busy}>{p.saveProfile}</Button>
     {telegram && <Button type="button" variant="outline" onClick={()=>window.location.assign(`/api/auth/telegram/start?locale=${locale}&link=1`)}>{p.linkTelegram}</Button>}
   </div>
 </form></Card>;
}
