'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard,BookOpenCheck,ShieldCheck,NotebookTabs,Telescope,WalletCards,Files,Users,Menu,ArrowUpRight,PanelLeft,PlugZap } from 'lucide-react';
import { messages,type Locale } from '@/i18n/messages';
import { portal } from '@/i18n/portal';
import { integrationMessages } from '@/i18n/integrations';
import type { Account } from '@/lib/api/types';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';
import { Button } from './ui/button';
import { Avatar,AvatarFallback } from './ui/avatar';
import { Sheet,SheetContent,SheetTitle,SheetTrigger,SheetHeader,SheetClose } from './ui/sheet';
import { Tooltip,TooltipTrigger,TooltipContent,TooltipProvider } from './ui/tooltip';
import { Separator } from './ui/separator';

export function AdminNavigation({locale,account}:{locale:Locale;account:Account}) {
 const pathname=usePathname();const p=portal[locale],m=messages[locale];
 const links=[
  {enabled:true,path:'',label:p.dashboard,Icon:LayoutDashboard},
  {enabled:account.catalog,path:'/catalog',label:m.review,Icon:BookOpenCheck},
  {enabled:account.payments,path:'/payments',label:p.payments,Icon:WalletCards},
  {enabled:account.reviews,path:'/reviews',label:p.reviews,Icon:Files},
  {enabled:account.catalog,path:'/discovery',label:p.discovery,Icon:Telescope},
  {enabled:account.edit||account.publish,path:'/content',label:p.content,Icon:NotebookTabs},
  {enabled:account.support,path:'/accounts',label:locale==='am'?'መለያዎች':'Accounts',Icon:Users},
  {enabled:account.plans||account.refunds,path:'/billing',label:p.billing,Icon:WalletCards},
  {enabled:account.roles,path:'/access',label:m.access,Icon:ShieldCheck},
  {enabled:account.roles,path:'/integrations',label:integrationMessages[locale].title,Icon:PlugZap},
 ].filter(link=>link.enabled);
 const navigation=<nav className="grid gap-1" aria-label={m.admin}>{links.map(({path,label,Icon})=><Link key={path}
   href={`/${locale}/admin${path}`} className="admin-link" aria-current={pathname===`/${locale}/admin${path}`?'page':undefined}>
   <Icon size={18} strokeWidth={1.6} className="shrink-0"/>{label}
 </Link>)}</nav>;
 const profile=<div className="mb-8 flex items-center gap-3 px-2">
   <Avatar className="size-10 rounded-xl"><AvatarFallback className="rounded-xl bg-primary/15 font-semibold text-primary">{account.name.slice(0,1).toUpperCase()}</AvatarFallback></Avatar>
   <div className="min-w-0"><p className="truncate text-sm font-semibold">{account.name}</p><p className="truncate text-xs text-muted-foreground">{account.email}</p></div>
 </div>;
 return <TooltipProvider><aside className="admin-rail">
   <Link href={`/${locale}`} aria-label="Schoaid"><Logo compact/></Link>
   <Separator className="rail-desktop my-1 bg-card/10"/>
   {links.slice(0,5).map(({path,label,Icon})=><Tooltip key={path}><TooltipTrigger asChild>
     <Button asChild variant="ghost" className="rail-desktop size-10 p-0 text-rail-foreground hover:bg-accent hover:text-accent-foreground">
       <Link href={`/${locale}/admin${path}`} aria-label={label}><Icon size={19} strokeWidth={1.6}/></Link>
     </Button></TooltipTrigger><TooltipContent side="right">{label}</TooltipContent></Tooltip>)}
   <div className="rail-desktop flex-1"/>
   <Sheet><SheetTrigger asChild><Button variant="ghost" className="size-10 p-0 text-rail-foreground lg:hidden" aria-label={p.navigation}><Menu size={20}/></Button></SheetTrigger>
     <SheetContent side="left" className="w-72 border-transparent bg-sidebar p-5">
       <SheetHeader className="mb-8 p-0"><SheetTitle><Logo/></SheetTitle></SheetHeader>{profile}
       <nav className="grid gap-1">{links.map(({path,label,Icon})=><SheetClose asChild key={path}><Link className="admin-link"
         href={`/${locale}/admin${path}`}><Icon size={18}/>{label}</Link></SheetClose>)}</nav>
     </SheetContent>
   </Sheet>
   <ThemeToggle locale={locale}/>
 </aside>
 <aside className="admin-sidebar">
   {profile}<div className="mb-3 flex items-center justify-between px-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{m.admin}<PanelLeft size={14}/></div>
   {navigation}<Separator className="my-6"/>
   <Link className="admin-link" href={`/${locale}/dashboard`}>{p.toDashboard}<ArrowUpRight size={16} className="ml-auto"/></Link>
   <Link className="admin-link" href={`/${locale}`}>{m.discover}<ArrowUpRight size={16} className="ml-auto"/></Link>
 </aside></TooltipProvider>;
}
