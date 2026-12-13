'use client';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import type { Locale } from '@/i18n/messages';
import { formMessages } from '../form-messages';
export function CountryMultiSelect({locale,options,value,onChange,emptyLabel,max=40,ariaLabel}:{locale:Locale;options:{code:string;name:string}[];value:string[];onChange:(countries:string[])=>void;emptyLabel?:string;max?:number;ariaLabel?:string}){
  const t=formMessages[locale];
  return <div className="grid gap-2"><FormSelect value="" disabled={value.length>=max} onValueChange={code=>{if(code&&!value.includes(code))onChange([...value,code]);}} aria-label={ariaLabel??t.eligibleCitizenships}><FormSelectOption value="">{t.selectCountry}</FormSelectOption>{options.filter(option=>!value.includes(option.code)).map(option=><FormSelectOption key={option.code} value={option.code}>{option.name}</FormSelectOption>)}</FormSelect>
    {!value.length?<p className="text-sm text-muted-foreground">{emptyLabel??t.allCountries}</p>:<div className="flex flex-wrap gap-2">{value.map(code=>{const name=options.find(option=>option.code===code)?.name??code;return <Badge key={code} variant="secondary" className="gap-1 pl-3"><span>{name}</span><Button type="button" variant="ghost" size="icon" aria-label={`${t.removeCountry}: ${name}`} onClick={()=>onChange(value.filter(item=>item!==code))}><X size={14}/></Button></Badge>;})}</div>}
  </div>;
}
