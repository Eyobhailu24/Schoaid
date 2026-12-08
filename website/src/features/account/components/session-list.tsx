'use client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Monitor,ShieldCheck } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog,AlertDialogTrigger,AlertDialogContent,AlertDialogTitle,AlertDialogDescription,AlertDialogAction,AlertDialogCancel } from '@/components/ui/alert-dialog';
import type { Locale } from '@/i18n/messages';
import { getAccountSessions,revokeAccountSession,revokeOtherAccountSessions } from '../api';
import { useAccountAction } from '../hooks/use-account-settings';
import { accountMessages } from '../messages';
import { AccountFeedback } from './account-feedback';

function device(agent:string|null,fallback:string){
  if(!agent)return fallback;
  const browser=/Edg\//.test(agent)?'Edge':/Firefox\//.test(agent)?'Firefox':/Chrome\//.test(agent)?'Chrome':/Safari\//.test(agent)?'Safari':'';
  const os=/Android/.test(agent)?'Android':/iPhone|iPad/.test(agent)?'iOS':/Windows/.test(agent)?'Windows':/Macintosh/.test(agent)?'macOS':/Linux/.test(agent)?'Linux':'';
  return [browser,os].filter(Boolean).join(' · ')||fallback;
}
export function SessionList({locale,userId}:{locale:Locale;userId:string}){
  const t=accountMessages[locale],sessions=useQuery({queryKey:['account-sessions',userId],queryFn:({signal})=>getAccountSessions(signal),staleTime:30000,retry:false}),action=useAccountAction(userId);
  const [notice,setNotice]=useState('');
  const date=(value:string)=>new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(new Date(value))+' UTC';
  function confirm(label:string,description:string,task:()=>Promise<unknown>,message:string){return <AlertDialog><AlertDialogTrigger asChild><Button variant="outline" disabled={action.isPending}>{label}</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogTitle className="text-lg font-semibold">{label}</AlertDialogTitle><AlertDialogDescription className="text-sm leading-6 text-muted-foreground">{description}</AlertDialogDescription><div className="flex justify-end gap-2"><AlertDialogCancel>{t.cancel}</AlertDialogCancel><AlertDialogAction onClick={()=>{setNotice('');action.mutate(task,{onSuccess:()=>setNotice(message)});}}>{t.confirm}</AlertDialogAction></div></AlertDialogContent></AlertDialog>;}
  return <div className="grid gap-4"><AccountFeedback locale={locale} error={sessions.error??action.error} notice={notice}/>
    {sessions.isPending?<Card className="p-6"><p role="status" className="text-muted-foreground">{t.loading}</p></Card>:sessions.isError?<Button className="justify-self-start" variant="outline" onClick={()=>void sessions.refetch()}>{t.retry}</Button>:<>
      {sessions.data.some(session=>!session.current)&&<div className="justify-self-end">{confirm(t.endOthers,t.endOthersCopy,revokeOtherAccountSessions,t.sessionsEnded)}</div>}
      {!sessions.data.length&&<Card className="p-6"><p className="text-muted-foreground">{t.noSessions}</p></Card>}
      {sessions.data.map(session=><Card className="gap-4 p-5 sm:p-7" key={session.id}><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-start gap-3"><Monitor size={22} className="mt-1 shrink-0 text-primary"/><div><h3 className="font-semibold">{device(session.userAgent,t.unknownDevice)}</h3>{session.ipAddress&&<p className="mt-1 text-sm text-muted-foreground">{t.ipAddress}: {session.ipAddress}</p>}</div></div>{session.current?<Badge variant="secondary"><ShieldCheck size={14}/>{t.currentSession}</Badge>:confirm(t.endSession,t.endSessionCopy,()=>revokeAccountSession(session.id),t.sessionEnded)}</div>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">{([[t.created,session.createdAt],[t.updated,session.updatedAt],[t.expires,session.expiresAt]]).map(([label,value])=><div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1">{date(value)}</dd></div>)}</dl>
      </Card>)}
    </>}
  </div>;
}
