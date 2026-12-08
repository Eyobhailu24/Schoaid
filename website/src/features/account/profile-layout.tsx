import { requireLocale } from '@/i18n/locale';
import { requireAccount } from '@/lib/api/server';
import { accountMessages } from './messages';
import { ProfileNavigation } from './components/profile-navigation';
export async function ProfileLayout({params,children,admin=false}:{params:Promise<{locale:string}>;children:React.ReactNode;admin?:boolean}){
  const locale=requireLocale((await params).locale),base=`/${locale}/${admin?'admin/profile':'profile'}`,account=await requireAccount(locale,base),t=accountMessages[locale];
  const content=<div className="grid min-w-0 gap-6"><header className="grid gap-2"><p className="text-sm font-medium text-primary">{account.name}</p><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.myProfile}</h1><p className="max-w-2xl text-sm leading-6 text-muted-foreground">{admin?t.adminIntro:t.intro}</p></header><ProfileNavigation locale={locale} base={base} admin={admin}/>{children}</div>;
  return admin?content:<main className="shell py-7 sm:py-10">{content}</main>;
}
