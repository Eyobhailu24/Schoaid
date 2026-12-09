import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { requireLocale } from '@/i18n/locale';
import { operationsMessages } from '@/i18n/operations';
import { ApiError } from '@/lib/api/client';
import { requireAccount,serverApi } from '@/lib/api/server';
import { ResourceList,type ListColumn,type ListResult } from '@/features/admin/components/resource-list';
import type { EditorialItem } from '@/features/admin/types';
import { CandidateDetail,SourceDetail,type Candidate,type DiscoverySource } from './components/discovery-detail';
import { KnowledgeDetail,type KnowledgeArticle } from './components/knowledge-detail';
import { AutomationDetail,type AutomationItem } from './components/automation-detail';
import { OperationsOverview,type Overview } from './components/overview';
import { KnowledgeSettings,AutomationSchedules } from './components/settings';
import { KnowledgePlayground } from './components/playground';
import { OperationCard,OperationFields } from './components/shared';
import { assistantMessages } from '@/i18n/assistant';
import { PlatformEditor,type PlatformEntry } from './components/platform-editor';
export type Area='discovery'|'knowledge'|'automation';
type Props={params:Promise<{locale:string;id?:string}>;searchParams?:Promise<Record<string,string|string[]|undefined>>;area:Area;view:string;detail?:boolean;create?:boolean};
export async function OperationsPage({params,searchParams,area,view,detail=false,create=false}:Props) {
 const {locale:language,id}=await params,locale=requireLocale(language),t=operationsMessages[locale],base=`/${locale}/admin/${area}/${view}`;
 const actor=await requireAccount(locale,base+(id?'/'+id:''));
 if(area==='discovery'?!actor.catalog:!actor[area])notFound();
 async function read<T>(path:string){try{return await serverApi<T>(path,true);}catch(error){if(error instanceof ApiError&&error.status===404)notFound();throw error;}}
 const back=<Button asChild variant="ghost" className="mb-4 justify-self-start"><Link href={base}>{t.back}</Link></Button>;
 if(area==='knowledge'&&view==='platform'&&(detail||create)){
  if(create&&!actor.manageKnowledge)notFound();
  const [item,destinations]=await Promise.all([create?undefined:read<PlatformEntry>('/admin/knowledge/platform/'+encodeURIComponent(id!)),read<string[]>('/admin/knowledge/platform/destinations')]);
  return <PlatformEditor key={`${item?.id??'new'}-${item?.version??0}`} locale={locale} item={item} destinations={destinations}/>;
 }
 if(create){if(area!=='discovery'||view!=='sources'||!actor.publish)notFound();return <>{back}<SourceDetail locale={locale}/></>;}
 if(detail){
  if(!id)notFound();const path=`/admin/${area}/${view}/${encodeURIComponent(id)}`;
  if(area==='discovery'&&view==='candidates'){
   const item=await read<Candidate>(path),linked=item.cycleId?await read<EditorialItem>('/admin/scholarships/'+item.cycleId):undefined;
   return <>{back}<CandidateDetail key={item.id+'-'+item.status} locale={locale} item={item} linked={linked}/></>;
  }
  if(area==='discovery'&&view==='sources')return <>{back}<SourceDetail locale={locale} item={await read<DiscoverySource>(path)}/></>;
  if(area==='knowledge')return <>{back}<KnowledgeDetail locale={locale} item={await read<KnowledgeArticle>(path)}/></>;
  if(area==='automation')return <>{back}<AutomationDetail locale={locale} kind={view as 'jobs'|'tasks'|'runs'} item={await read<AutomationItem>(path)}/></>;
  const item=await read<Record<string,unknown>>(path);return <section className="grid gap-4">{back}<h1 className="text-3xl font-bold">{t.runs}</h1><OperationCard><OperationFields locale={locale} item={item} fields={['status','startedAt','completedAt','checked','errors']}/></OperationCard></section>;
 }
 if(view==='overview'&&area!=='discovery')return <OperationsOverview locale={locale} area={area} initial={await read<Overview>('/admin/'+area)}/>;
 if(area==='knowledge'&&view==='settings')return <KnowledgeSettings locale={locale} initial={await read('/admin/knowledge/settings')}/>;
 if(area==='knowledge'&&view==='playground')return <KnowledgePlayground locale={locale}/>;
 if(area==='automation'&&view==='schedules')return <AutomationSchedules locale={locale} initial={await read('/admin/automation/schedules')}/>;
 const raw=await searchParams??{},query=new URLSearchParams();
 for(const key of ['q','sort','direction','page','pageSize','status'])if(typeof raw[key]==='string')query.set(key,raw[key]);
 const endpoint=`/admin/${area}/${view}/list`,initial=await read<ListResult>(endpoint+(query.size?'?'+query:''));
 const keys=area==='knowledge'?view==='platform'?['title','locale','state','revision','updatedAt']:['title','locale','revision','status','publishedAt']:area==='automation'?view==='tasks'?['kind','status','startedAt']:view==='jobs'?['kind','status','attempts','runAt','completedAt']:['kind','status','startedAt','completedAt']:view==='candidates'?['title','source','status','createdAt']:view==='sources'?['label','url','createdAt']:['startedAt','status','checked','errors'];
 const columns:ListColumn[]=keys.map(key=>({key,label:t[key as keyof typeof t]??key,date:/At$/.test(key)}));
 const states=area==='knowledge'?view==='platform'?['draft','published','archived']:['pending','indexing','indexed','outdated','failed']:view==='candidates'?['pending','accepted','dismissed']:view==='sources'?[]:view==='jobs'?['pending','running','retrying','failed','completed']:['running','failed','completed','interrupted'];
 const canCreate=area==='discovery'&&view==='sources'&&actor.publish||area==='knowledge'&&view==='platform'&&actor.manageKnowledge;
 return <div className="grid gap-4">{area==='knowledge'&&view==='articles'&&actor.catalog&&actor.edit&&<Button asChild className="justify-self-end"><Link href={`/${locale}/admin/content/help/new`}>{t.addArticle}</Link></Button>}<ResourceList locale={locale} title={view==='platform'?assistantMessages[locale].platform:t[view as keyof typeof t]??view} endpoint={endpoint} initial={initial} initialQuery={query.toString()} basePath={base} create={canCreate} columns={columns} valueLabels={t} statuses={states.map(value=>({value,label:t[value as keyof typeof t]??value}))} description={area==='knowledge'?t.knowledgeHelp:area==='automation'?t.maintenanceHelp:undefined}/></div>;
}
