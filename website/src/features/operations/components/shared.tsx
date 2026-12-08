'use client';
import { Card } from '@/components/ui/card';
import type { Locale } from '@/i18n/messages';
import { operationLabel,operationsMessages } from '@/i18n/operations';
export function OperationFields({locale,item,fields}:{locale:Locale;item:Record<string,unknown>;fields:string[]}) {
 const t=operationsMessages[locale];
 return <dl className="grid gap-5 sm:grid-cols-2">{fields.map(key=>{
  const value=item[key];const date=typeof value==='string'&&/At$|lastSeen/.test(key)?new Date(value):null;
  const display=value==null?t.never:typeof value==='boolean'?(value?t.enabled:t.offline):date&&!Number.isNaN(date.getTime())?new Intl.DateTimeFormat(locale==='am'?'am-ET':'en',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}).format(date)+' UTC':typeof value==='number'?new Intl.NumberFormat(locale).format(value):operationLabel(locale,String(value));
  return <div key={key} className="grid min-w-0 gap-1"><dt className="text-sm text-muted-foreground">{operationLabel(locale,key)}</dt><dd className="break-words font-medium">{display}</dd></div>;
 })}</dl>;
}
export function OperationFeedback({error,success,locale,queued=false}:{error:Error|null;success:boolean;locale:Locale;queued?:boolean}) {
 const t=operationsMessages[locale];return <>{error&&<p role="alert" className="text-destructive">{error.message}</p>}{success&&<p role="status" className="text-primary">{queued?t.queued:t.saved}</p>}</>;
}
export function OperationCard({children}:{children:React.ReactNode}){return <Card className="gap-4 p-5 sm:p-6">{children}</Card>;}
