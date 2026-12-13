'use client';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApplications, workspaceKey } from '../hooks/use-workspace';
import { roadmapMessages } from '@/i18n/roadmaps';
import { messages, type Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import type { Page } from '@/lib/api/pagination';
import type { Application } from '@/lib/api/types';

export function Checklists({ userId, initial, locale, application }: { userId: string; initial: Page<Application>; locale: Locale; application?: string }) {
  const m = messages[locale];
  const client = useQueryClient();
  const prefix = workspaceKey('applications', userId, locale);
  const key = [...prefix, initial.page, initial.pageSize, application];
  const query = useApplications(userId, locale, initial, application);
  const details=useMutation({mutationFn:({id,notes,status}:{id:string;notes:string;status:string})=>api(`/applications/${id}`,{
    method:'PATCH',body:JSON.stringify({notes,status})}),onSuccess:()=>client.invalidateQueries({queryKey:prefix})});
  const update = useMutation({
    mutationFn: ({ application, task, complete }: { application: string; task: string; complete: boolean }) =>
      api(`/applications/${application}/tasks/${task}`, { method: 'PATCH', body: JSON.stringify({ complete }) }),
    onMutate: async ({ application, task, complete }) => {
      await client.cancelQueries({ queryKey: prefix });
      const previous = client.getQueryData<Page<Application>>(key);
      client.setQueryData<Page<Application>>(key, (page) => page && ({...page, items:page.items.map((item) => item.id === application
        ? { ...item, tasks: item.tasks.map((entry) => entry.id === task ? { ...entry, complete } : entry) }
        : item)}));
      return previous;
    },
    onError: (_, __, previous) => client.setQueryData(key, previous),
    onSettled: () => client.invalidateQueries({ queryKey: prefix }),
  });

  if (!query.data?.items.length) return <Card asChild><p className="panel text-muted-foreground">{m.noApplications}</p></Card>;
  return <div className="grid gap-4">
    {update.isError && <p role="alert" className="text-sm text-destructive">{m.genericError}</p>}
    {query.data.items.map((application) => {
      const count = application.tasks.filter((task) => task.complete).length;
      return <Card asChild key={application.id}><article className="panel scroll-mt-5" key={application.id} id={application.id}>
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="text-xl font-semibold"><Link href={`/${locale}/scholarships/${application.cycleId}`} className="hover:underline">{application.title}</Link></h2>
          <span className="rounded-full bg-secondary px-3 py-1 text-sm text-brand">{count}/{application.tasks.length} {m.completed}</span>
        </div>
        <Button asChild variant="outline" className="mt-4"><Link href={application.roadmapRevisionId?`/${locale}/applications/${application.id}/roadmap`:`/${locale}/scholarships/${application.cycleId}/roadmap`}>{roadmapMessages[locale].view}</Link></Button>
        <Progress className="mt-4 h-1.5 bg-secondary" value={application.tasks.length?count/application.tasks.length*100:0} aria-label={m.completed}/>
        <ul className="mt-4 grid divide-y divide-line">
          {application.tasks.map((task) => <li key={task.id}>
            <Label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
              <Checkbox className="size-5" checked={task.complete} disabled={update.isPending}
                onCheckedChange={(e) => update.mutate({ application: application.id, task: task.id, complete: (e === true) })} />
              <span className={task.complete ? 'text-muted-foreground line-through' : ''}>{m.tasks[task.key as keyof typeof m.tasks] || task.title}</span>
            </Label>
          </li>)}
        </ul>
        <form className="mt-4 grid gap-3" onSubmit={event=>{
          event.preventDefault();const data=new FormData(event.currentTarget);
          details.mutate({id:application.id,notes:String(data.get('notes')),status:String(data.get('status'))});
        }}>
          <Label className="label">{locale==='am'?'ሁኔታ':'Status'}<FormSelect name="status" defaultValue={application.status}>
            {['planning','in_progress','submitted','accepted','declined','withdrawn'].map(value=><FormSelectOption key={value} value={value}>{value.replaceAll('_',' ')}</FormSelectOption>)}
          </FormSelect></Label>
          <Label className="label">{locale==='am'?'ማስታወሻ':'Notes'}<Textarea name="notes" maxLength={5000} rows={3} defaultValue={application.notes}/></Label>
          <Button className="w-fit" disabled={details.isPending}>{locale==='am'?'አስቀምጥ':'Save'}</Button>
          {details.isError&&details.variables?.id===application.id&&<p role="alert" className="text-destructive">{details.error.message}</p>}
        </form>
        <a href={application.officialUrl} className="mt-3 inline-flex text-sm font-semibold text-brand underline" target="_blank" rel="noopener noreferrer">{m.source}</a>
      </article></Card>;
    })}
  </div>;
}
