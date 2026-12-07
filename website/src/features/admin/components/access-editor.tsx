'use client';

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs,TabsList,TabsTrigger } from "@/components/ui/tabs";
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { messages, type Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import { AccountLookup } from './account-lookup';
import { adminMessages } from '../messages';
import type { AccessCatalog, Role } from '../types';

const newRole: Role = { code: '', name: '', description: '', permissions: [] };

export function AccessEditor({ locale, initial, userId }: { locale: Locale; initial: AccessCatalog; userId: string }) {
  const m = adminMessages[locale];
  const ui = messages[locale];
  const [tab, setTab] = useState<'roles' | 'templates' | 'assignments'>('roles');
  const [role, setRole] = useState<Role>(newRole);
  const [template, setTemplate] = useState('');
  const [bundle,setBundle]=useState<Role>();
  const client = useQueryClient();
  const key = ['access', userId];
  const catalog = useQuery({ queryKey: key, initialData: initial, queryFn: ({ signal }) => api<AccessCatalog>('/admin/access', { signal }) });
  const custom = catalog.data.roles.filter(({ code }) => !['admin', 'customer'].includes(code));
  const write = useMutation({
    mutationFn: ({ path, value }: { path: string; value: object }) => api(path, { method: 'PUT', body: JSON.stringify(value) }),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
  const selected = catalog.data.templates.find(({code})=>code===template);
  const additional = selected?.permissions.filter(code=>!role.permissions.includes(code))??[];
  const apply = () => {
    if (selected) setRole((current) => ({
      ...current, permissions: [...new Set([...current.permissions, ...selected.permissions])],
    }));
  };

  return <section className="grid gap-4">
    <Tabs value={tab} onValueChange={value=>{setTab(value as typeof tab);write.reset();}}>
      <TabsList className="h-auto flex-wrap bg-secondary p-1.5" aria-label={ui.access}>
        {(['roles','templates','assignments'] as const).map(value=><TabsTrigger value={value} key={value} className="min-h-10 rounded-xl px-5">{m[value]}</TabsTrigger>)}
      </TabsList>
    </Tabs>
    {write.isError && <p role="alert" className="text-sm text-destructive">{locale === 'en' ? write.error.message : ui.genericError}</p>}
    {write.isSuccess && <p role="status" className="text-sm text-primary">{m.done}</p>}
    {tab === 'roles' && <Card asChild><form className="panel grid gap-4" onSubmit={(event) => {
      event.preventDefault();
      write.mutate({ path: '/admin/roles', value: { code: role.code, name: role.name, permissions: role.permissions } });
    }}>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => setRole(newRole)}>{m.createRole}</Button>
        {custom.map((item) => <Button key={item.code} type="button" variant={role.code === item.code ? 'primary' : 'outline'} onClick={() => setRole(item)}>{item.name}</Button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Label className="label">{m.code}<Input required pattern="[a-z][a-z0-9_]+" maxLength={40} className="field" value={role.code}
          onChange={(e) => setRole({ ...role, code: e.target.value })} /></Label>
        <Label className="label">{m.roleName}<Input required maxLength={80} className="field" value={role.name}
          onChange={(e) => setRole({ ...role, name: e.target.value })} /></Label>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Label className="label flex-1">{m.chooseTemplate}<NativeSelect className="field" value={template} onChange={(e) => setTemplate(e.target.value)}>
          <NativeSelectOption value="">{m.chooseTemplate}</NativeSelectOption>
          {catalog.data.templates.map((item) => <NativeSelectOption key={item.code} value={item.code}>{item.name}</NativeSelectOption>)}
        </NativeSelect></Label>
        <Button type="button" variant="outline" disabled={!template} onClick={apply}>{m.applyTemplate}</Button>
      </div>
      {template && <p className="hint">{additional.length
        ? additional.map(code=>catalog.data.permissions.find(permission=>permission.code===code)?.label??code).join(' · ')
        : (locale==='am'?'አዲስ ፈቃድ የለም።':'All permissions are already included.')}</p>}
      {Object.entries(Object.groupBy(catalog.data.permissions, (permission) => permission.area)).map(([area, permissions]) =>
        <fieldset className="rounded-xl border border-transparent p-3" key={area}>
          <legend className="px-2 font-semibold">{area}</legend>
          {permissions?.map((permission) => <Label key={permission.code} className="flex items-start gap-2 py-2 text-sm">
            <Checkbox className="mt-1 accent-brand" checked={role.permissions.includes(permission.code)}
              onCheckedChange={(event) => setRole({
                ...role, permissions: (event === true) ? [...role.permissions, permission.code] : role.permissions.filter((key) => key !== permission.code),
              })} />
            <span><strong className="font-medium">{permission.label}</strong><br /><span className="hint">{permission.description}</span></span>
          </Label>)}
        </fieldset>)}
      <Button type="submit" className="justify-self-start" disabled={write.isPending}>{m.saveRole}</Button>
    </form></Card>}
    {tab === 'templates' && <div className="grid gap-3">
      <Button className="w-fit" onClick={()=>setBundle(newRole)}>{locale==='am'?'አብነት ፍጠር':'Create template'}</Button>
      {bundle&&<Card asChild><form className="panel grid gap-3" onSubmit={event=>{event.preventDefault();write.mutate({path:'/admin/templates',value:bundle});}}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Label className="label">{m.code}<Input className="field" required pattern="[a-z][a-z0-9_]+" value={bundle.code} onChange={event=>setBundle({...bundle,code:event.target.value})}/></Label>
          <Label className="label">{m.roleName}<Input className="field" required minLength={2} maxLength={80} value={bundle.name} onChange={event=>setBundle({...bundle,name:event.target.value})}/></Label>
        </div>
        <Label className="label">{locale==='am'?'መግለጫ':'Description'}<Input className="field" maxLength={320} value={bundle.description} onChange={event=>setBundle({...bundle,description:event.target.value})}/></Label>
        {Object.entries(Object.groupBy(catalog.data.permissions,permission=>permission.area)).map(([area,permissions])=><fieldset key={area} className="grid gap-2 rounded-xl border border-transparent p-3">
          <legend className="font-medium">{area}</legend>
          {permissions?.map(({code,label})=><Label className="flex gap-2 text-sm" key={code}><Checkbox className="accent-brand"
            checked={bundle.permissions.includes(code)} onCheckedChange={(event) =>setBundle({...bundle,permissions:(event === true)?[...bundle.permissions,code]:bundle.permissions.filter(value=>value!==code)})}/>{label}</Label>)}
        </fieldset>)}
        <Button type="submit" className="w-fit" disabled={write.isPending}>{locale==='am'?'አስቀምጥ':'Save template'}</Button>
      </form></Card>}
      {catalog.data.templates.map((item) => <Card asChild key={item.code}><article className="panel" key={item.code}>
        <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{item.name}</h2><Button variant="ghost" onClick={()=>setBundle(item)}>{m.edit}</Button></div><p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
        <ul className="mt-2 list-inside list-disc text-sm">{item.permissions.map((code) =>
          <li key={code}>{catalog.data.permissions.find((permission) => permission.code === code)?.label || code}</li>)}</ul>
      </article></Card>)}
    </div>}
    {tab === 'assignments' && <><AccountLookup locale={locale}/><Card asChild><form className="panel grid gap-4" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
      write.mutate({ path: '/admin/assignments', value: { email: String(data.get('email')).trim(), role: data.get('role'), assign: button?.value !== 'revoke' } });
    }}>
      <Label className="label">{m.email}<Input type="email" required className="field" name="email" /></Label>
      <div className="label"><Label htmlFor="assignment-role">{m.role}</Label>
        <NativeSelect id="assignment-role" name="role" required className="field"><NativeSelectOption value="">{m.defaultRole}</NativeSelectOption>
          {catalog.data.roles.filter(item=>item.code!=='customer').map(({ code, name }) => <NativeSelectOption key={code} value={code}>{name}</NativeSelectOption>)}</NativeSelect>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" value="assign" disabled={write.isPending}>{m.grant}</Button>
        <Button type="submit" value="revoke" variant="outline" disabled={write.isPending}>{m.revoke}</Button>
      </div>
    </form></Card></>}
  </section>;
}
