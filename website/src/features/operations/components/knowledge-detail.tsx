'use client';
import Link from 'next/link';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { useAdminMutation } from '@/features/admin/hooks/use-admin-mutation';
import type { Locale } from '@/i18n/messages';
import { operationsMessages } from '@/i18n/operations';
import { OperationCard,OperationFeedback,OperationFields } from './shared';
import { useOperationsQuery } from '../hooks/use-operations-query';
export type KnowledgeArticle={id:string;slug:string;title:string;locale:string;revision:number;status:string;publishedAt:string;error?:string;passages:{position:number;passage:string}[]};
export function KnowledgeDetail({locale,item:initial}:{locale:Locale;item:KnowledgeArticle}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),write=useAdminMutation();
 const live=useOperationsQuery('/admin/knowledge/articles/'+initial.id,initial),item=live.data;
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{item.title}</h1><OperationFeedback locale={locale} error={write.error??live.error} success={write.isSuccess} queued/>
 <OperationCard><OperationFields locale={locale} item={item} fields={['locale','revision','status','publishedAt']}/>{item.error&&<p role="alert" className="text-destructive">{item.error}</p>}<div className="flex flex-wrap gap-3">{actor.manageKnowledge&&<Button disabled={write.isPending||item.status==='indexing'} onClick={()=>write.mutate({path:`/admin/knowledge/articles/${item.id}/reindex`,method:'POST'})}>{t.reindex}</Button>}{actor.catalog&&<Button asChild variant="outline"><Link href={`/${locale}/admin/content/help/${encodeURIComponent(item.slug+'~'+item.locale)}`}>{t.editArticle}</Link></Button>}</div><p className="text-sm text-muted-foreground">{t.editContentHelp}</p></OperationCard>
 <h2 className="text-xl font-semibold">{t.passages}</h2>{!item.passages.length&&<p className="text-muted-foreground">{t.noPassages}</p>}{item.passages.map(passage=><OperationCard key={passage.position}><p className="whitespace-pre-wrap break-words leading-7">{passage.passage}</p></OperationCard>)}
 </section>;
}
