import { publicMetadata } from '@/lib/seo';
import { siteMessages } from '@/i18n/site';
export const dynamic = 'force-dynamic';
import { Card } from "@/components/ui/card";
import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';
import { PageIntro } from '@/components/page-intro';
import { Button } from '@/components/ui/button';
import { price, type Plans } from '@/features/billing/types';
import { requireLocale } from '@/i18n/locale';
import { messages } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { roadmapMessages } from '@/i18n/roadmaps';
import { serverApi } from '@/lib/api/server';

export default async function Pricing({ params }: {params:Promise<{locale:string}>}) {
 const locale=requireLocale((await params).locale); const p=portal[locale]; const m=messages[locale];
 const [plans,roadmaps]=await Promise.all([serverApi<Plans>('/billing/plans').catch(()=>null),serverApi<{available:boolean}>(`/roadmaps/availability?locale=${locale}`).catch(()=>({available:false}))]);
 const amounts=[plans?.stripe && price(plans.stripe.amount,plans.stripe.currency,locale),plans?.telebirr && (plans.direct || plans.manual) && price(plans.telebirr.amount,'ETB',locale)].filter(Boolean);
 return <main className="shell grid gap-4 py-7"><PageIntro title={p.premium} body={p.premiumCopy}/>
   <div className="grid gap-4 md:grid-cols-2">
     <Card asChild><article className="panel enter grid content-start gap-4"><h2 className="text-2xl font-bold">{p.free}</h2>
       <ul className="grid gap-3">{[p.explore,m.applications,p.help].map(label=><li className="flex items-center gap-2" key={label}><Check size={18}/>{label}</li>)}</ul>
       <Button variant="outline" asChild><Link href={`/${locale}#scholarships`}>{p.explore}</Link></Button>
     </article></Card>
     <Card asChild><article className="panel enter enter-later grid content-start gap-4 border-transparent"><Sparkles size={22} className="text-brand"/><h2 className="text-2xl font-bold">{p.premium}</h2>
       <p className="text-lg font-semibold">{amounts.join(' / ') || p.unavailable}</p>
       <ul className="grid gap-3">{[p.locked,p.document,p.essay,...(roadmaps.available?[roadmapMessages[locale].benefit]:[])].map(label=><li className="flex items-center gap-2" key={label}><Check size={18}/>{label}</li>)}</ul>
       <Button asChild><Link href={`/${locale}/billing`}>{p.billing}</Link></Button>
     </article></Card>
   </div>
 </main>;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = requireLocale((await params).locale); const t = siteMessages[locale];
  return publicMetadata(locale, '/pricing', t.premium, t.pricingDescription);
}
