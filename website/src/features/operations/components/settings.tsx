'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { useAdminMutation } from '@/features/admin/hooks/use-admin-mutation';
import type { Locale } from '@/i18n/messages';
import { operationsMessages } from '@/i18n/operations';
import { OperationCard,OperationFeedback } from './shared';
export function KnowledgeSettings({locale,initial}:{locale:Locale;initial:{generationEnabled:boolean;dailyLimit:number}}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),write=useAdminMutation();
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{t.settings}</h1><p className="text-muted-foreground">{t.generationHelp}</p><OperationFeedback locale={locale} error={write.error} success={write.isSuccess}/><OperationCard><form key={JSON.stringify(initial)} className="grid max-w-xl gap-5" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);write.mutate({path:'/admin/knowledge/settings',value:{generationEnabled:data.has('generationEnabled'),dailyLimit:Number(data.get('dailyLimit'))}});}}>
 <Label className="flex items-center gap-2"><Checkbox name="generationEnabled" disabled={!actor.manageKnowledge} defaultChecked={initial.generationEnabled}/>{t.generationEnabled}</Label><Label className="grid gap-2">{t.dailyLimit}<Input name="dailyLimit" type="number" required min={1} max={10000} step={1} defaultValue={initial.dailyLimit} disabled={!actor.manageKnowledge}/></Label><p className="text-sm text-muted-foreground">{t.budgetHelp}</p>{actor.manageKnowledge&&<Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button>}</form></OperationCard></section>;
}
export function AutomationSchedules({locale,initial}:{locale:Locale;initial:{enabled:boolean;intervalDays:7|14}}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),write=useAdminMutation();
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{t.schedules}</h1><p className="text-muted-foreground">{t.scheduleHelp}</p><OperationFeedback locale={locale} error={write.error} success={write.isSuccess}/><OperationCard><h2 className="text-xl font-semibold">{t.discovery_scan}</h2><form key={JSON.stringify(initial)} className="grid max-w-xl gap-5" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);write.mutate({path:'/admin/automation/schedules',value:{enabled:data.has('enabled'),intervalDays:Number(data.get('intervalDays'))}});}}>
 <Label className="flex items-center gap-2"><Checkbox name="enabled" disabled={!actor.manageAutomation} defaultChecked={initial.enabled}/>{t.enabled}</Label><Label className="grid gap-2">{t.schedule}<FormSelect name="intervalDays" defaultValue={String(initial.intervalDays)} disabled={!actor.manageAutomation}><FormSelectOption value="7">{t.weekly}</FormSelectOption><FormSelectOption value="14">{t.fortnightly}</FormSelectOption></FormSelect></Label>{actor.manageAutomation&&<Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button>}</form></OperationCard></section>;
}
