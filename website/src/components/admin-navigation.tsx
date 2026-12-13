'use client';
import { accountMessages } from '@/features/account/messages';
import { operationsMessages } from '@/i18n/operations';
import { roadmapMessages } from '@/i18n/roadmaps';
import { adminUi } from '@/features/admin/ui-messages';
import { integrationMessages } from '@/i18n/integrations';
import { messages,type Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { authClient } from '@/lib/api/auth';
import type { Account } from '@/lib/api/types';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpenCheck,Files,LayoutDashboard,LogOut,Menu,NotebookTabs,PanelLeftClose,PanelLeftOpen,PlugZap,ShieldCheck,UserRound,Users,WalletCards } from 'lucide-react';
import Link from 'next/link';
import { usePathname,useRouter } from 'next/navigation';
import { createContext,useContext,useEffect,useState } from 'react';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';
import { Button } from './ui/button';
import { Sheet,SheetContent,SheetHeader,SheetTitle,SheetTrigger } from './ui/sheet';
import { Tooltip,TooltipContent,TooltipProvider,TooltipTrigger } from './ui/tooltip';
const AdminContext = createContext<Account | null>(null);
export function useAdminAccount() { const account = useContext(AdminContext); if (!account)
    throw new Error('Admin layout is required.'); return account; }
export function AdminNavigation({ locale, account, children }: {
    locale: Locale;
    account: Account;
    children: React.ReactNode;
}) {
    const pathname = usePathname(), router = useRouter(), client = useQueryClient();
    const p = portal[locale], m = messages[locale], t = adminUi[locale];
    const [collapsed, setCollapsed] = useState(false), [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
    useEffect(() => { try {
        setCollapsed(localStorage.getItem('schoaid-admin-collapsed') === 'true');
    }
    catch { } }, []);
    const toggle = () => setCollapsed(value => { try {
        localStorage.setItem('schoaid-admin-collapsed', String(!value));
    }
    catch { } return !value; });
    const links = [
        {
            enabled: true, path: '', label: p.dashboard, Icon: LayoutDashboard
        },
        {
            enabled: account.catalog, path: '/catalog', label: m.review, Icon: BookOpenCheck
        },
        {
            enabled: account.payments, path: '/payments', label: p.payments, Icon: WalletCards
        },
        {
            enabled: account.reviews, path: '/reviews', label: p.reviews, Icon: Files
        },
        {
            enabled: account.catalog || account.edit || account.publish, path: '/content', label: p.content, Icon: NotebookTabs
        },
        {
            enabled: account.support, path: '/accounts', label: t.users, Icon: Users
        },
        {
            enabled: account.plans || account.refunds, path: '/billing', label: p.billing, Icon: WalletCards
        },
        {
            enabled: account.roles, path: '/access', label: m.access, Icon: ShieldCheck
        },
        {
            enabled: account.roles, path: '/integrations', label: integrationMessages[locale].title, Icon: PlugZap
        },
        {enabled:account.catalog,path:'/discovery',label:operationsMessages[locale].discovery,Icon:BookOpenCheck},
        {enabled:account.knowledge,path:'/knowledge',label:operationsMessages[locale].knowledge,Icon:NotebookTabs},
        {enabled:account.roadmaps,path:'/roadmaps',label:roadmapMessages[locale].title,Icon:BookOpenCheck},
        {enabled:account.automation,path:'/automation',label:operationsMessages[locale].automation,Icon:PlugZap},
        {enabled:true,path:'/profile',label:accountMessages[locale].myProfile,Icon:UserRound},
    ].filter(link => link.enabled);
    async function signOut() { setBusy(true); setError(''); try {
        const result = await authClient.signOut();
        if (result.error)
            throw new Error();
        client.clear();
        router.replace(`/${locale}/sign-in`);
        router.refresh();
    }
    catch {
        setError(m.genericError);
        setBusy(false);
    } }
    function navigation(compact: boolean) {
        return <div className="flex min-h-0 flex-1 flex-col gap-3">
  <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto" aria-label={m.admin}>
   {links.map(({ path, label, Icon }) => {
                const href = `/${locale}/admin${path}`, active = path ? pathname === href || pathname.startsWith(href + '/') : pathname === href;
                const link = <Button asChild variant="ghost" className={`admin-link w-full ${compact ? 'justify-center px-0' : 'justify-start'}`}><Link href={href} aria-label={compact ? label : undefined} aria-current={active ? 'page' : undefined} onClick={() => setOpen(false)}><Icon size={19} className="shrink-0"/>{!compact && <span>{label}</span>}</Link></Button>;
                return compact ? <Tooltip key={path}><TooltipTrigger asChild>{link}</TooltipTrigger><TooltipContent side="right">{label}</TooltipContent></Tooltip> : <div key={path}>{link}</div>;
            })}
  </nav>
  <div className="grid gap-1 border-t pt-3">
   <div className={`flex items-center ${compact ? 'justify-center' : 'gap-2'}`}><ThemeToggle locale={locale}/></div>
   <Button variant="ghost" disabled={busy} aria-label={m.signOut} className={compact ? 'px-0' : 'justify-start'} onClick={() => void signOut()}><LogOut size={18}/>{!compact && m.signOut}</Button>
   {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>
 </div>;
    }
    return <AdminContext.Provider value={account}><TooltipProvider><main className="admin-shell" data-collapsed={collapsed}>
  <aside className="admin-sidebar hidden md:flex">
   <div className={`mb-5 flex items-center gap-2 ${collapsed ? 'flex-col' : 'justify-between'}`}><Link href={`/${locale}/admin`} aria-label="Schoaid"><Logo compact={collapsed}/></Link>
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={collapsed ? t.expand : t.collapse} aria-expanded={!collapsed}>{collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}</Button>
   </div>{navigation(collapsed)}
  </aside>
  <div className="min-w-0">
   <header className="flex items-center justify-between gap-3 rounded-2xl bg-sidebar p-3 md:hidden"><Link href={`/${locale}/admin`}><Logo /></Link>
    <Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><Button variant="ghost" size="icon" aria-label={p.navigation}><Menu /></Button></SheetTrigger>
     <SheetContent side="left" data-scroll-surface="sidebar" className="flex w-72 flex-col bg-sidebar p-5 text-sidebar-foreground"><SheetHeader className="mb-5 p-0"><SheetTitle>{m.admin}</SheetTitle></SheetHeader>{navigation(false)}</SheetContent>
    </Sheet>
   </header>
   <div className="admin-workspace">{children}</div>
  </div>
 </main></TooltipProvider></AdminContext.Provider>;
}
