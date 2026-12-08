'use client';
import { useRouter,usePathname } from 'next/navigation';
import { Languages,Clock3,Bell } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import type { Locale } from '@/i18n/messages';
import { saveProfilePreferences } from '../api';
import type { StudyProfile } from './profile-form';
import { useAccountAction } from '../hooks/use-account-settings';
import { accountMessages } from '../messages';
import { AccountFeedback } from './account-feedback';
export function PreferencesForm({locale,userId,profile,timeZones}:{locale:Locale;userId:string;profile:StudyProfile;timeZones:string[]}){
  const t=accountMessages[locale],save=useAccountAction(userId),router=useRouter(),path=usePathname();
  return <Card className="gap-5 p-5 sm:p-7"><form className="grid max-w-3xl gap-6" onSubmit={event=>{
    event.preventDefault();const values=new FormData(event.currentTarget),preferred=String(values.get('locale'));
    save.mutate(()=>saveProfilePreferences({locale:preferred as Locale,timeZone:String(values.get('timeZone')),reminders:values.has('reminders')}),{onSuccess:()=>{if(preferred!==locale)router.replace(path.replace(/^\/(en|am)(?=\/)/,'/'+preferred));}});
  }}>
    <div className="grid gap-5 sm:grid-cols-2"><div className="grid gap-2"><Label htmlFor="preference-language" className="flex items-center gap-2"><Languages size={16} className="text-primary"/>{t.language}</Label><FormSelect id="preference-language" name="locale" defaultValue={profile.locale}><FormSelectOption value="en">English</FormSelectOption><FormSelectOption value="am">አማርኛ</FormSelectOption></FormSelect></div>
      <div className="grid gap-2"><Label htmlFor="preference-timezone" className="flex items-center gap-2"><Clock3 size={16} className="text-primary"/>{t.timeZone}</Label><FormSelect id="preference-timezone" name="timeZone" required defaultValue={profile.timeZone}>{[...new Set([profile.timeZone,...timeZones])].map(zone=><FormSelectOption key={zone} value={zone}>{zone.replaceAll('_',' ')}</FormSelectOption>)}</FormSelect></div>
    </div>
    <div className="flex items-start gap-3 rounded-xl bg-secondary/60 p-4"><Bell size={19} className="mt-0.5 shrink-0 text-primary"/><div className="grid gap-2"><Label className="flex items-start gap-3"><Checkbox name="reminders" defaultChecked={profile.reminders}/>{t.reminders}</Label><p className="text-sm leading-6 text-muted-foreground">{t.remindersHelp}</p></div></div>
    <AccountFeedback locale={locale} error={save.error} notice={save.isSuccess?t.saved:undefined}/><Button className="justify-self-start" disabled={save.isPending}>{save.isPending?t.saving:t.savePreferences}</Button>
  </form></Card>;
}
