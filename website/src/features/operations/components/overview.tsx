'use client';
import { Badge } from '@/components/ui/badge';
import { useOperationsQuery } from '../hooks/use-operations-query';
import type { Locale } from '@/i18n/messages';
import { operationLabel,operationsMessages } from '@/i18n/operations';
import { OperationCard,OperationFields } from './shared';
import { assistantMessages } from '@/i18n/assistant';
export type Overview={worker:{online:boolean;lastSeen:string|null};counts:{status:string;count:number}[];platform?:{published:number;draft:number;archived:number;total:number};providerConfigured?:boolean;providers?:{id:string;status:string}[]};
export function OperationsOverview({locale,area,initial}:{locale:Locale;area:'knowledge'|'automation';initial:Overview}) {
 const t=operationsMessages[locale];
 const query=useOperationsQuery('/admin/'+area,initial);
 const data=query.data;
 return <section className="grid gap-5"><h1 className="text-3xl font-bold">{t[area]}</h1><p className="text-muted-foreground">{area==='knowledge'?t.knowledgeHelp:t.maintenanceHelp}</p>{query.error&&<p role="alert" className="text-destructive">{query.error.message}</p>}
 <div className="grid gap-4 xl:grid-cols-2"><OperationCard><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t.worker}</h2><Badge variant={data.worker.online?'secondary':'outline'}>{data.worker.online?t.online:t.offline}</Badge></div><OperationFields locale={locale} item={data.worker} fields={['lastSeen']}/><p className="text-sm text-muted-foreground">{t.workerHelp}</p></OperationCard>
 {area==='knowledge'&&<OperationCard><h2 className="text-xl font-semibold">{t.provider}</h2><p>{data.providerConfigured?t.configured:t.missing}</p><p className="text-sm text-muted-foreground">{t.generationHelp}</p></OperationCard>}</div>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{area==='knowledge'&&<OperationCard><h2 className="text-sm text-muted-foreground">{t.published}</h2><p className="text-3xl font-semibold">{new Intl.NumberFormat(locale).format(data.counts.reduce((sum,row)=>sum+row.count,0))}</p></OperationCard>}{data.counts.map(row=><OperationCard key={row.status}><h2 className="text-sm text-muted-foreground">{operationLabel(locale,row.status)}</h2><p className="text-3xl font-semibold">{new Intl.NumberFormat(locale).format(row.count)}</p></OperationCard>)}{data.platform&&<OperationCard><h2 className="text-sm text-muted-foreground">{assistantMessages[locale].platform}</h2><p className="text-3xl font-semibold">{new Intl.NumberFormat(locale).format(data.platform.published)}</p></OperationCard>}</div>
 {data.providers&&<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data.providers.map(provider=><OperationCard key={provider.id}><h2 className="font-semibold">{operationLabel(locale,provider.id)}</h2><p>{operationLabel(locale,provider.status)}</p></OperationCard>)}</div>}
 </section>;
}
