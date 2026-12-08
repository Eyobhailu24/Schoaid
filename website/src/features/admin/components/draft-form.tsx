'use client';
import { useMemo,useState } from 'react';
import { locationOptions } from '@/features/account/location-options';
import { formMessages } from '../form-messages';
import { CountryMultiSelect } from './country-multi-select';

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { FormSelect, FormSelectOption } from "@/components/ui/form-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Button } from '@/components/ui/button';
import { messages, type Locale } from '@/i18n/messages';
import type { Degree, Funding } from '@/lib/api/types';
import { adminMessages } from '../messages';
import type { DraftInput, EditorialItem, Translation } from '../types';

const levels: Degree[] = ['bachelor', 'master', 'doctorate'];
const funding: Funding[] = ['full', 'partial', 'unknown'];

export function DraftForm({ locale, item, prefill, busy, onSave, onClose }: {
  locale: Locale; item?: EditorialItem; prefill?: { title:string; officialUrl:string; deadline?:string; opensOn?:string; eligibility?:string; fundingDetails?:string }; busy: boolean; onSave: (draft: DraftInput) => void; onClose: () => void;
}) {
  const m = adminMessages[locale];
  const ui = messages[locale],f=formMessages[locale];
  const countries=useMemo(()=>locationOptions(locale).countries,[locale]);
  const [citizenships,setCitizenships]=useState(item?.eligibilityRules?.citizenships??[]);
  const fields = [
    { key: 'providerName', label: m.provider, required: true, fixed: true },
    { key: 'cycle', label: m.cycle, required: true, fixed: true, placeholder: '2027/28' },
    { key: 'officialUrl', label: m.source, required: true, type: 'url' },
    { key: 'applicationUrl', label: m.application, type: 'url' },
    { key: 'opensOn', label: m.opens, type: 'date' },
    { key: 'deadline', label: m.deadline, type: 'date' },
  ] as const;
  const copyFields = [['title', m.title], ['summary', m.summary], ['fundingDetails', m.covers], ['eligibility', m.eligibility]] as const;
  const existing = item?.translations;
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '').trim();
    const copy = (language: Locale): Translation => ({
      title: value(`${language}-title`), summary: value(`${language}-summary`),
      fundingDetails: value(`${language}-fundingDetails`), eligibility: value(`${language}-eligibility`),
    });
    const amharic = copy('am');
    onSave({
      ...(item?{slug:item.slug}:{}),providerName:item?.providerName??value('providerName'),country:item?.country??value('country'),cycle:item?.cycle??value('cycle'),
      funding: value('funding') as Funding, degrees: form.getAll('degree') as Degree[],
      officialUrl: value('officialUrl'), applicationUrl: value('applicationUrl') || undefined,
      opensOn: value('opensOn') || undefined, deadline: value('deadline') || undefined,
      eligibilityRules:{
        citizenships,
        education:form.getAll('required-education').map(String),
        english:value('test')&&value('minimum')?{test:value('test'),score:Number(value('minimum'))}:undefined,
      },
      closed: form.has('closed'), en: copy('en'), am: Object.values(amharic).some(Boolean) ? amharic : undefined,
    });
  }

  return <Card asChild><form className="panel grid gap-5" onSubmit={submit}>
    <h2 className="text-xl font-semibold">{item ? m.edit : m.newDraft}</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(({ key, label, ...options }) => item&&'fixed' in options?<div className="grid gap-2" key={key}><p className="text-sm text-muted-foreground">{label}</p><p className="font-medium">{item[key]}</p></div>:<Label className="label" key={key}>{label}
        <Input className="field" name={key} defaultValue={item?.[key] ?? (key==='officialUrl'||key==='deadline'||key==='opensOn' ? prefill?.[key] : '')} required={'required' in options}
          readOnly={Boolean(item && 'fixed' in options)} type={'type' in options ? options.type : 'text'}
          placeholder={'placeholder' in options ? options.placeholder : undefined} />
      </Label>)}
      {item?<div className="grid gap-2"><p className="text-sm text-muted-foreground">{m.country}</p><p className="font-medium">{countries.find(country=>country.code===item.country)?.name??item.country}</p></div>:<Label className="label">{m.country}<FormSelect name="country" required defaultValue=""><FormSelectOption value="">{f.selectCountry}</FormSelectOption>{countries.map(country=><FormSelectOption key={country.code} value={country.code}>{country.name}</FormSelectOption>)}</FormSelect></Label>}
      <Label className="label">{m.funding}<FormSelect name="funding" defaultValue={item?.funding ?? 'unknown'} className="field">
        {funding.map((value) => <FormSelectOption key={value} value={value}>{ui[value]}</FormSelectOption>)}
      </FormSelect></Label>
      <fieldset><legend className="mb-2 text-sm font-medium">{m.degree}</legend><div className="flex flex-wrap gap-3">
        {levels.map((value) => <Label className="flex items-center gap-1.5 text-sm" key={value}>
          <Checkbox name="degree" value={value} defaultChecked={item?.degrees.includes(value)} className="accent-brand" />{ui[value]}
        </Label>)}
      </div></fieldset>
    </div>
    <Label className="flex items-center gap-2 text-sm"><Checkbox name="closed" defaultChecked={item?.closed} className="accent-brand" />{m.closed}</Label>
    <details className="rounded-xl border border-transparent p-3"><summary className="cursor-pointer font-semibold">{m.eligibility}</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2"><Label>{f.eligibleCitizenships}</Label><CountryMultiSelect locale={locale} options={countries} value={citizenships} onChange={setCitizenships}/></div>
        <Label className="label">{locale==='am'?'የፈተና ዓይነት':'Required English test'}<FormSelect name="test" className="field" defaultValue={item?.eligibilityRules?.english?.test??''}>
          <FormSelectOption value="">—</FormSelectOption>{['IELTS','TOEFL','DUOLINGO','PTE','CAMBRIDGE'].map(test=><FormSelectOption value={test} key={test}>{test}</FormSelectOption>)}
        </FormSelect></Label>
        <Label className="label">{locale==='am'?'ዝቅተኛ ውጤት':'Minimum score'}<Input name="minimum" className="field" type="number" min={0} max={250} step={0.1} defaultValue={item?.eligibilityRules?.english?.score}/></Label>
        <fieldset><legend className="font-medium">{locale==='am'?'የተጠናቀቀ ዲግሪ':'Prior education'}</legend>
          {(['secondary',...levels] as const).map(value=><Label className="flex items-center gap-2 text-sm" key={value}><Checkbox name="required-education" value={value}
            defaultChecked={item?.eligibilityRules?.education?.includes(value)}/>{value==='secondary'?(locale==='am'?'ሁለተኛ ደረጃ':'Secondary school'):ui[value]}</Label>)}
        </fieldset>
      </div>
    </details>
    {(['en', 'am'] as const).map((language) => <fieldset key={language} className="grid gap-3 rounded-xl border border-transparent p-4">
      <legend className="px-2 font-semibold">{language === 'en' ? m.english : m.amharic}</legend>
      {copyFields.map(([key, label]) => <Label className="label" key={key}>{label}
        <Textarea lang={language} name={`${language}-${key}`} className="field" rows={key === 'title' ? 1 : 3}
          required={language === 'en'} defaultValue={existing?.[language]?.[key] ?? (language==='en' ? key==='title' ? prefill?.title.slice(0,160) : key==='eligibility'||key==='fundingDetails'?prefill?.[key]:'' : '')} />
      </Label>)}
    </fieldset>)}
    <div className="flex gap-2"><Button type="submit" disabled={busy}>{m.save}</Button>
      <Button type="button" variant="outline" onClick={onClose}>{m.close}</Button></div>
  </form></Card>;
}
