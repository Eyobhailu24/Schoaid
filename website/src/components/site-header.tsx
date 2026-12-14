'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Languages,ArrowUpRight } from 'lucide-react';
import { useAccount } from '@/features/account/hooks/use-account';
import { messages,type Locale } from '@/i18n/messages';
import { downloadMessages } from '@/i18n/downloads';
import { portal } from '@/i18n/portal';
import { AccountMenu } from './account-menu';
import { Button } from './ui/button';
import { Logo } from './logo';
import { ThemeToggle } from './theme-toggle';

export function SiteHeader({locale}:{locale:Locale}) {
 const m=messages[locale],p=portal[locale];const account=useAccount();
 const pathname=usePathname();const other=locale==='en'?'am':'en';
 if(pathname.startsWith(`/${locale}/admin`))return null;
 const links=[
  {href:`/${locale}#scholarships`,text:m.discover},{href:`/${locale}/guides`,text:p.guides},
  {href:`/${locale}/help`,text:p.help},{href:`/${locale}/pricing`,text:p.premium},
  {href:`/${locale}/download`,text:downloadMessages[locale].nav},
  ...(account.data&&!account.data.staff?[{href:`/${locale}/dashboard`,text:p.mySpace}]:[]),
  ...(account.data?.staff?[{href:`/${locale}/admin`,text:m.admin}]:[]),
 ];
 return <header className="site-header">
   <div className="shell flex min-h-20 flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3">
    <Link href={`/${locale}`} aria-label="Schoaid"><Logo/></Link>
    <nav aria-label={p.navigation} className="order-3 flex w-full gap-5 overflow-x-auto pb-1 text-sm font-medium text-muted-foreground lg:order-none lg:w-auto lg:pb-0">
      {links.map(({href,text})=><Link className="shrink-0 rounded-lg py-2 transition-colors hover:text-primary" href={href} key={href}>{text}</Link>)}
    </nav>
    <div className="flex items-center gap-1 sm:gap-2">
      <ThemeToggle locale={locale}/>
      {account.data?<AccountMenu key={account.data.id} locale={locale} account={account.data}/>:<>
        <Button asChild variant="ghost" className="px-2"><Link href={pathname.replace(/^\/(en|am)(?=\/|$)/,`/${other}`)} lang={other}><Languages size={16}/><span className="hidden sm:inline">{m.language}</span></Link></Button>
        <Button asChild><Link href={`/${locale}/sign-in`}>{m.signIn}<ArrowUpRight size={15}/></Link></Button>
      </>}
    </div>
   </div>
 </header>;
}
