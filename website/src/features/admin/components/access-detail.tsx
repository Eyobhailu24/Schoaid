'use client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Locale } from '@/i18n/messages';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import type { AccessCatalog,Role } from '../types';
import { adminUi } from '../ui-messages';
import { ConfirmAction } from './confirm-action';
export function AccessDetail({ locale, kind, catalog, item }: {
    locale: Locale;
    kind: 'roles' | 'templates';
    catalog: AccessCatalog;
    item?: Role;
}) {
    const t = adminUi[locale], router = useRouter(), write = useAdminMutation(), base = `/${locale}/admin/access/${kind}`;
    const [role, setRole] = useState<Role>(item ?? {
        code: '', name: '', description: '', permissions: []
    }), [mode, setMode] = useState('scratch');
    const builtIn = kind === 'roles' && !!item && ['admin', 'customer'].includes(item.code);
    const areas = [...new Set(catalog.permissions.map(p => p.area))];
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={base}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item?.name ?? t.add + ' ' + t[kind]}</h1>
  {write.error && <p role="alert" className="text-destructive">{write.error.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
  <Card className="gap-5 p-6">
   {builtIn && <p className="rounded-xl bg-secondary p-4 text-secondary-foreground">{t.builtInHelp}</p>}
   {!item && kind === 'roles' && <div className="grid gap-3 sm:grid-cols-2"><Label className="grid gap-2">{t.new}<FormSelect value={mode} onValueChange={setMode}><FormSelectOption value="scratch">{t.scratch}</FormSelectOption><FormSelectOption value="template">{t.fromTemplate}</FormSelectOption></FormSelect></Label>
    {mode === 'template' && <Label className="grid gap-2">{t.templates}<FormSelect defaultValue="" onValueChange={code => { const template = catalog.templates.find(x => x.code === code); if (template)
            setRole(r => ({ ...r, permissions: [...template.permissions] })); }}><FormSelectOption value="">{t.fromTemplate}</FormSelectOption>{catalog.templates.map(x => <FormSelectOption key={x.code} value={x.code}>{x.name}</FormSelectOption>)}</FormSelect></Label>}
   </div>}
   {builtIn?<div className="grid gap-4"><p className="text-sm text-muted-foreground">{role.description}</p><h2 className="text-lg font-semibold">{t.permissions}</h2><ul className="grid gap-3">{catalog.permissions.filter(permission=>role.code==='admin'||role.permissions.includes(permission.code)).map(permission=><li key={permission.code} className="rounded-xl bg-secondary/50 p-4"><p className="font-medium">{permission.label}</p><p className="mt-1 text-sm text-muted-foreground">{permission.description}</p></li>)}</ul></div>:<form className="grid gap-5" onSubmit={event => { event.preventDefault(); write.mutate({ path: `/admin/${kind}`, method: item ? 'PUT' : 'POST', value:item?role:{name:role.name,description:role.description,permissions:role.permissions} }, { onSuccess: result => { if (!item&&result.id)
            router.replace(base + '/' + encodeURIComponent(result.id)); } }); }}>
    <Label className="grid gap-2">{t.name}<Input required minLength={2} maxLength={80} value={role.name} disabled={builtIn} onChange={e=>setRole({...role,name:e.target.value})}/></Label>
    <Label className="grid gap-2">{t.description}<Textarea maxLength={320} value={role.description} disabled={builtIn} onChange={e => setRole({ ...role, description: e.target.value })}/></Label>
    <div className="grid gap-4"><h2 className="text-lg font-semibold">{t.permissions}</h2>{areas.map(area => <fieldset key={area} className="grid gap-3 rounded-xl bg-secondary/50 p-4"><legend className="px-1 font-semibold">{area}</legend>{catalog.permissions.filter(p => p.area === area).map(permission => <Label key={permission.code} className="flex items-start gap-3"><Checkbox className="mt-0.5" disabled={builtIn} checked={role.permissions.includes(permission.code) || builtIn && item?.code === 'admin'} onCheckedChange={checked => setRole(r => ({ ...r, permissions: checked === true ? [...new Set([...r.permissions, permission.code])] : r.permissions.filter(p => p !== permission.code) }))}/><span><span className="block">{permission.label}</span><span className="block text-sm font-normal text-muted-foreground">{permission.description}</span></span></Label>)}</fieldset>)}</div>
    {!builtIn && <div className="flex flex-wrap gap-2"><Button disabled={write.isPending}>{t.save}</Button>{item && <ConfirmAction locale={locale} label={t.delete} disabled={write.isPending} onConfirm={() => write.mutate({ path: `/admin/${kind}/${encodeURIComponent(item.code)}`, method: 'DELETE' }, { onSuccess: () => router.replace(base) })}/>}</div>}
   </form>}
  </Card>
 </section>;
}
