import { PageIntro } from '@/components/page-intro';
import { Button } from '@/components/ui/button';
import { Card } from "@/components/ui/card";
import { requireLocale } from '@/i18n/locale';
import { messages } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { requireAccount,serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/pagination';
import type { Application,Listing } from '@/lib/api/types';
import { privateMetadata } from '@/lib/seo';
import { ArrowUpRight,Bookmark,CircleHelp,ClipboardList,FileText,GraduationCap,UserRound,WalletCards } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
export const metadata = privateMetadata;
export default async function Dashboard({ params }: {
    params: Promise<{
        locale: string;
    }>;
}) {
    const locale = requireLocale((await params).locale);
    const p = portal[locale];
    const m = messages[locale];
    const account = await requireAccount(locale, `/${locale}/dashboard`);
    if (account.staff)
        redirect(`/${locale}/admin`);
    const [saved, applications, billing] = await Promise.all([
        serverApi<Page<Listing>>(`/saved?locale=${locale}&pageSize=1`, true), serverApi<Page<Application>>(`/applications?locale=${locale}&pageSize=3`, true),
        serverApi<{
            access: {
                active: boolean;
            };
        }>('/billing?pageSize=1', true),
    ]);
    const tiles = [
        {
            label: m.saved, suffix: 'saved', Icon: Bookmark, count: saved.total
        },
        {
            label: m.applications, suffix: 'applications', Icon: ClipboardList, count: applications.total
        },
        { label: p.profile, suffix: 'profile', Icon: UserRound }, { label: p.reviews, suffix: 'reviews', Icon: FileText },
        { label: p.billing, suffix: 'billing', Icon: WalletCards }, { label: p.help, suffix: 'help', Icon: CircleHelp },
    ];
    return <main className="shell grid gap-5 py-7">
    <PageIntro title={p.mySpace} body={p.dashboardCopy}>
      <Button asChild variant="outline"><Link href={`/${locale}/`}>{p.explore}<ArrowUpRight size={16} aria-hidden/></Link></Button>
    </PageIntro>
    <div className="enter enter-later grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map(({ label, suffix, Icon, count }) => <Card asChild key={suffix}><Link key={suffix} href={`/${locale}/${suffix}`} className="panel lift group flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-secondary text-brand"><Icon size={20} aria-hidden/></span>
        <span className="font-semibold">{label}</span>
        {typeof count === 'number' && <span className="rounded-full bg-secondary px-2.5 py-1 text-sm font-semibold">{count}</span>}
        <ArrowUpRight className="ml-auto text-muted-foreground group-hover:text-brand" size={18} aria-hidden/>
      </Link></Card>)}
    </div>
    <Card asChild><section className="panel">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{p.workspace}</h2>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-brand">{billing.access.active ? p.active : p.free}</span>
      </div>
      {applications.items.length ? <ul className="divide-y divide-line">{applications.items.slice(0, 3).map((application) => <li key={application.id}><Link className="flex items-center justify-between gap-3 py-3 font-medium hover:text-brand" href={`/${locale}/applications?application=${application.id}#${application.id}`}>{application.title}<span className="hint">
          {application.tasks.filter((task) => task.complete).length}/{application.tasks.length} {m.completed}</span></Link></li>)}</ul>
            : <Link className="inline-flex items-center gap-2 text-sm font-semibold text-brand" href={`/${locale}#scholarships`}><GraduationCap size={18} aria-hidden/>{p.nextStep}</Link>}
      <p className="mt-4 text-sm text-muted-foreground">{account.name}</p>
    </section></Card>
  </main>;
}
