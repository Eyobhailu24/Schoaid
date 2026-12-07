'use client';
import { Card } from "@/components/ui/card";
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useAccount } from '@/features/account/hooks/use-account';
import type { Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { api } from '@/lib/api/client';
type Match={fit:'matches'|'different'|'unknown';checks:{type:string;value:string;status:'meets'|'missing'|'verify';url:string}[]};
export function ProfileFit({id,locale}:{id:string;locale:Locale}) {
 const p=portal[locale], am=locale==='am';const user=useAccount().data;
 const match=useQuery({queryKey:['profile-fit',user?.id,id,locale],enabled:!!user,
   queryFn:({signal})=>api<Match>(`/scholarships/${id}/match?locale=${locale}`,{signal})});
 if(!match.data)return null;
 const outcomes={meets:am?'ያሟላል':'Meets',missing:am?'አያሟላም':'Does not meet',verify:am?'ያረጋግጡ':'Check'};
 return <Card asChild><section className="panel grid gap-2">
   <h2 className="text-lg font-semibold">{p.match}</h2>
   {match.data.fit==='unknown'?<Link className="text-brand underline" href={`/${locale}/profile`}>{p.matchUnknown}</Link>
     :<p className="text-sm font-medium">{match.data.fit==='matches'?p.matchYes:p.matchNo}</p>}
   {!!match.data.checks.length && <ul className="grid gap-2">{match.data.checks.map((check,index)=><li key={index} className="text-sm">
     <a href={check.url} target="_blank" rel="noreferrer" className="text-brand underline">{check.value}</a> · {outcomes[check.status]}
   </li>)}</ul>}
   <p className="hint">{p.checkEligibility}</p>
 </section></Card>;
}
