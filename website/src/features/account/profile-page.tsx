import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { accountMessages } from './messages';
import type { AccountDetails as Details } from './api';
import { AccountDetails } from './components/account-details';
import { AccountSecurity } from './components/account-security';
import { AccountSettings } from './components/account-settings';
import { SessionList } from './components/session-list';
import { ProfileForm,type StudyProfile } from './components/profile-form';
import { PreferencesForm } from './components/preferences-form';
import { locationOptions } from './location-options';

export type ProfileSection='account'|'security'|'sessions'|'study'|'preferences';
export async function ProfilePage({params,section,admin=false}:{params:Promise<{locale:string}>;section:ProfileSection;admin?:boolean}){
  const locale=requireLocale((await params).locale),base=`/${locale}/${admin?'admin/profile':'profile'}`,account=await requireAccount(locale,base+'/'+section),t=accountMessages[locale];
  let content:React.ReactNode;
  if(section==='sessions')content=<SessionList locale={locale} userId={account.id}/>;
  else if(section==='study'||section==='preferences'){
    const profile=await serverApi<StudyProfile>('/profile',true),options=locationOptions(locale);
    content=section==='study'?<ProfileForm userId={account.id} locale={locale} profile={profile} options={options}/>:<PreferencesForm locale={locale} userId={account.id} profile={profile} timeZones={options.timeZones}/>;
  }else{
    const settings=await serverApi<Details>('/account/settings',true);
    if(section==='account')content=<div className="grid gap-5"><AccountDetails locale={locale} initial={settings} base={base}/>{!admin&&<AccountSettings locale={locale} userId={account.id}/>}</div>;
    else{
      const providers=await serverApi<{telegram:boolean}>('/auth-providers');
      content=<AccountSecurity locale={locale} initial={settings} telegram={providers.telegram}/>;
    }
  }
  const copy={account:t.accountCopy,security:t.securityCopy,sessions:t.sessionsCopy,study:t.studyCopy,preferences:t.preferencesCopy};
  return <section className="grid min-w-0 gap-5"><div className="grid gap-1"><h2 className="text-xl font-semibold">{t[section]}</h2><p className="max-w-3xl text-sm leading-6 text-muted-foreground">{copy[section]}</p></div>{content}</section>;
}
