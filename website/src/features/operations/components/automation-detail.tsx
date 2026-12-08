'use client';
import Link from 'next/link';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { ConfirmAction } from '@/features/admin/components/confirm-action';
import { useAdminMutation } from '@/features/admin/hooks/use-admin-mutation';
import type { Locale } from '@/i18n/messages';
import { operationLabel,operationsMessages } from '@/i18n/operations';
import { OperationCard,OperationFeedback,OperationFields } from './shared';
import { useOperationsQuery } from '../hooks/use-operations-query';
export type AutomationItem=Record<string,unknown>&{id:string;kind:string;status?:string;error?:string;history?:Record<string,unknown>[]};
export function AutomationDetail({locale,item:initial,kind}:{locale:Locale;item:AutomationItem;kind:'jobs'|'tasks'|'runs'}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),write=useAdminMutation();
 const live=useOperationsQuery(`/admin/automation/${kind}/${initial.id}`,initial),item=live.data;
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{operationLabel(locale,item.kind)}</h1><OperationFeedback locale={locale} error={write.error??live.error} success={write.isSuccess} queued/>
 <OperationCard>{kind==='tasks'&&<p className="text-muted-foreground">{operationLabel(locale,item.kind+'_note')}</p>}<OperationFields locale={locale} item={item} fields={kind==='jobs'?['status','runAt','attempts','lastAttemptAt','completedAt']:kind==='tasks'?['status','pending','failed','startedAt','completedAt']:['status','startedAt','completedAt']}/>{item.error&&<p className="text-destructive" role="alert">{item.error}</p>}
 {kind==='jobs'&&<><p className="text-sm text-muted-foreground">{t.retryHelp}</p>{actor.manageAutomation&&['failed','retrying'].includes(item.status??'')&&<ConfirmAction locale={locale} label={t.retry} description={t.retryHelp} disabled={write.isPending} onConfirm={()=>write.mutate({path:`/admin/automation/jobs/${item.id}/retry`,method:'POST'})}/>}</>}
 {kind==='tasks'&&item.kind==='discovery_scan'&&actor.manageAutomation&&actor.publish&&<Button className="self-start" disabled={write.isPending} onClick={()=>write.mutate({path:'/admin/automation/tasks/discovery_scan/run',method:'POST'})}>{t.runNow}</Button>}
 {kind==='tasks'&&item.kind==='help_index'&&actor.knowledge&&<Button asChild variant="outline" className="self-start"><Link href={`/${locale}/admin/knowledge/articles`}>{t.articles}</Link></Button>}
 {typeof item.jobId==='string'&&<Button asChild variant="outline" className="self-start"><Link href={`/${locale}/admin/automation/jobs/${item.jobId}`}>{t.jobs}</Link></Button>}
 </OperationCard>
 {item.history&&<><h2 className="text-xl font-semibold">{t.history}</h2>{!item.history.length&&<p>{t.noResults}</p>}{item.history.map((run,i)=><OperationCard key={i}><OperationFields locale={locale} item={run} fields={['status','startedAt','completedAt','error']}/></OperationCard>)}</>}
 </section>;
}
