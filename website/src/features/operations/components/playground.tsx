'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/messages';
import { operationLabel,operationsMessages } from '@/i18n/operations';
import { usePlayground } from '../hooks/use-playground';
import { OperationCard } from './shared';
import { assistantMessages } from '@/i18n/assistant';
export function KnowledgePlayground({locale}:{locale:Locale}) {
 const t=operationsMessages[locale],actor=useAdminAccount(),test=usePlayground();
 return <section className="grid gap-4"><h1 className="text-3xl font-bold">{t.playground}</h1><p className="text-muted-foreground">{t.generationHelp}</p><OperationCard><form className="grid gap-4" onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);test.mutate({question:String(data.get('question')),locale:data.get('locale') as Locale,generate:data.has('generate'),page:String(data.get('page'))||undefined});}}>
 <Label className="grid gap-2">{t.question}<Textarea name="question" required minLength={2} maxLength={600} rows={3}/></Label><Label className="grid gap-2 sm:max-w-xs">{t.locale}<FormSelect name="locale" defaultValue={locale}><FormSelectOption value="en">English</FormSelectOption><FormSelectOption value="am">አማርኛ</FormSelectOption></FormSelect></Label>
 <Label className="grid gap-2 sm:max-w-sm">{assistantMessages[locale].context}<FormSelect name="page" defaultValue=""><FormSelectOption value="">{assistantMessages[locale].automatic}</FormSelectOption>{Object.entries(assistantMessages[locale].destinations).map(([value,label])=><FormSelectOption key={value} value={value}>{label}</FormSelectOption>)}</FormSelect></Label>
 {actor.manageKnowledge&&<Label className="flex items-center gap-2"><Checkbox name="generate"/>{t.generate}</Label>}<Button disabled={test.isPending} className="justify-self-start">{t.test}</Button></form></OperationCard>
 {test.error&&<p role="alert" className="text-destructive">{test.error.message}</p>}{test.data&&<><OperationCard><h2 className="text-xl font-semibold">{t.answer}</h2><p className="text-sm text-muted-foreground">{t.mode}: {operationLabel(locale,test.data.mode==='no-match'?'noMatch':test.data.mode)}</p><p className="whitespace-pre-wrap leading-7">{test.data.answer}</p><ul className="grid gap-2">{test.data.sources.map((source,i)=><li key={i}><a className="text-primary underline" href={source.url}>{source.title}</a></li>)}</ul></OperationCard><h2 className="text-xl font-semibold">{t.retrieved}</h2>{!test.data.passages.length&&<p>{t.noPassages}</p>}{test.data.passages.map((passage,i)=><OperationCard key={i}><h3 className="font-semibold">{passage.title}</h3><p className="whitespace-pre-wrap leading-7">{passage.text}</p></OperationCard>)}</>}
 </section>;
}
