import { Card } from "@/components/ui/card";
import Link from 'next/link';
import { ArrowUpRight,Files,NotebookTabs,ShieldCheck,WalletCards } from 'lucide-react';
import { PageIntro } from '@/components/page-intro';
import { requireLocale } from '@/i18n/locale';
import { messages } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { operationsMessages } from '@/i18n/operations';
import { requireAccount, serverApi } from '@/lib/api/server';

type Item={status:string};
export default async function AdminDashboard({params}:{params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale);
 const account=await requireAccount(locale,`/${locale}/admin`);
 const p=portal[locale],m=messages[locale],am=locale==='am';
 const [editorial,payments,reviews]=await Promise.all([
   account.catalog?serverApi<{state:string}[]>('/admin/scholarships',true):[],
   account.payments?serverApi<Item[]>('/admin/payments',true):[],
   account.reviews?serverApi<Item[]>('/admin/reviews',true):[],
 ]);
 const cards=[
   {show:account.catalog,label:m.review,path:'catalog',Icon:NotebookTabs,count:editorial.filter(x=>x.state==='draft').length},
   {show:account.payments,label:p.payments,path:'payments',Icon:WalletCards,count:payments.filter(x=>['submitted','needs_review','auto_check'].includes(x.status)).length},
   {show:account.reviews,label:p.reviews,path:'reviews',Icon:Files,count:reviews.filter(x=>x.status!=='completed').length},
   {show:account.roles,label:m.access,path:'access',Icon:ShieldCheck},
   {show:account.catalog,label:operationsMessages[locale].discovery,path:'discovery/candidates',Icon:NotebookTabs},
   {show:account.knowledge,label:operationsMessages[locale].knowledge,path:'knowledge/overview',Icon:NotebookTabs},
   {show:account.automation,label:operationsMessages[locale].automation,path:'automation/overview',Icon:ShieldCheck},
 ];
 return <div className="grid gap-4">
   <PageIntro title={p.dashboard} body={am?'የሚጠብቁ ስራዎችዎን ይመልከቱ።':'See what needs your attention.'}/>
   <div className="enter enter-later grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
     {cards.filter(x=>x.show).map(({label,path,Icon,count})=><Card asChild key={path}><Link href={`/${locale}/admin/${path}`} key={path} className="panel lift grid gap-3">
       <span className="flex items-center justify-between"><span className="grid size-10 place-items-center rounded-xl bg-secondary text-brand"><Icon size={20}/></span>
         <ArrowUpRight size={17} className="text-brand"/></span>
       <span className="font-semibold">{label}</span>
       {typeof count==='number' && <span className="text-3xl font-semibold tabular-nums">{count}</span>}
     </Link></Card>)}
   </div>
 </div>;
}
