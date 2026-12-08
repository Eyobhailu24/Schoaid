'use client';
import { useAdminAccount } from '@/components/admin-navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FormSelect,FormSelectOption } from '@/components/ui/form-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Locale } from '@/i18n/messages';
import { api } from '@/lib/api/client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAdminMutation } from '../hooks/use-admin-mutation';
import type { AccessCatalog } from '../types';
import { adminUi } from '../ui-messages';
import { ConfirmAction } from './confirm-action';
export type AdminUser = {
    id: string;
    name: string;
    email: string;
    verified: boolean;
    status: string;
    roles: string[];
    roleCodes: string[];
    permissions: string[];
};
export function UserDetail({ locale, initial, assignment = false, catalog }: {
    locale: Locale;
    initial?: AdminUser;
    assignment?: boolean;
    catalog?: AccessCatalog;
}) {
    const actor = useAdminAccount(), t = adminUi[locale], router = useRouter(), write = useAdminMutation();
    const endpoint = assignment ? '/admin/access/users' : '/admin/users', base = `/${locale}/admin/${assignment ? 'access/assignments' : 'accounts'}`;
    const user = useQuery({
        queryKey: ['admin-user', actor.id, endpoint, initial?.id], initialData: initial, enabled: !!initial, queryFn: ({ signal }) => api<AdminUser>(endpoint + '/' + encodeURIComponent(initial!.id), { signal })
    });
    const [role, setRole] = useState('');
    const item = user.data;
    const readOnly = assignment || !!item && !actor.manageUsers || item?.status === 'deleted';
    return <section className="grid gap-4"><Button asChild variant="ghost" className="justify-self-start"><Link href={base}>{t.back}</Link></Button><h1 className="text-3xl font-bold">{item?.name ?? t.add + ' ' + t.users}</h1>
  {(write.error || user.error) && <p role="alert" className="text-destructive">{(write.error ?? user.error)?.message}</p>}{write.isSuccess && <p role="status" className="text-primary">{t.saved}</p>}
  <Card className="gap-4 p-6">{readOnly?<dl className="grid gap-4 sm:grid-cols-2"><div><dt className="text-sm text-muted-foreground">{t.name}</dt><dd className="mt-1 font-medium">{item?.name}</dd></div><div><dt className="text-sm text-muted-foreground">{t.email}</dt><dd className="mt-1 break-all">{item?.email}</dd></div><div><dt className="text-sm text-muted-foreground">{t.status}</dt><dd className="mt-1">{t[item?.status as 'active'|'suspended'|'deleted']??item?.status}</dd></div></dl>:<form key={item?.email ?? 'new'} className="grid max-w-2xl gap-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); write.mutate({ path: '/admin/users' + (item ? '/' + encodeURIComponent(item.id) : ''), method: item ? 'PATCH' : 'POST', value: { name: String(data.get('name')), email: String(data.get('email')), ...(!item ? { password: String(data.get('password')) } : {}) } }, { onSuccess: result => { if (!item && result.id)
            router.replace(base + '/' + encodeURIComponent(result.id)); } }); }}>
   <Label className="grid gap-2">{t.name}<Input name="name" required minLength={2} maxLength={100} defaultValue={item?.name}/></Label>
   <Label className="grid gap-2">{t.email}<Input name="email" type="email" required maxLength={254} defaultValue={item?.email}/></Label>
   {!item && <><Label className="grid gap-2">{t.password}<Input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128}/></Label><p className="text-sm text-muted-foreground">{t.passwordHelp}</p></>}
   {item && <p className="text-sm text-muted-foreground">{t.status}: {t[item.status as 'active' | 'suspended' | 'deleted'] ?? item.status}</p>}
   {!readOnly && <Button className="justify-self-start" disabled={write.isPending}>{t.save}</Button>}
  </form>}
  {item && !assignment && actor.manageUsers && item.status !== 'deleted' && <div className="flex flex-wrap gap-2 border-t pt-4">
   <ConfirmAction locale={locale} label={item.status === 'suspended' ? t.reactivate : t.suspend} disabled={write.isPending || item.id === actor.id} onConfirm={() => write.mutate({ path: `/admin/users/${encodeURIComponent(item.id)}/actions`, method: 'POST', value: { action: item.status === 'suspended' ? 'reactivate' : 'suspend', confirmed: true } })}/>
   <ConfirmAction locale={locale} label={t.sessions} disabled={write.isPending} onConfirm={() => write.mutate({ path: `/admin/users/${encodeURIComponent(item.id)}/actions`, method: 'POST', value: { action: 'revoke-sessions', confirmed: true } }, { onSuccess: () => { if (item.id === actor.id)
                router.replace(`/${locale}/sign-in`); } })}/>
   <ConfirmAction locale={locale} label={t.closeAccount} description={t.closeHelp} disabled={write.isPending || item.id === actor.id} onConfirm={() => write.mutate({ path: `/admin/users/${encodeURIComponent(item.id)}/actions`, method: 'POST', value: { action: 'delete', confirmed: true } })}/>
  </div>}
  </Card>
  {item && catalog && <Card className="gap-4 p-6"><h2 className="text-xl font-semibold">{t.roles}</h2>
   <ul className="grid gap-2">{['customer', ...item.roleCodes].map(code => <li className="flex items-center justify-between gap-3 rounded-xl bg-secondary/50 p-3" key={code}><span>{catalog.roles.find(r => r.code === code)?.name ?? code}</span>{code !== 'customer' && actor.assignRoles && <ConfirmAction locale={locale} label={t.revoke} disabled={write.isPending} onConfirm={() => write.mutate({ path: '/admin/assignments', value: { email: item.email, role: code, assign: false } })}/>}</li>)}</ul>
   {actor.assignRoles && item.status === 'active' && <form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); if (role)
            write.mutate({ path: '/admin/assignments', value: { email: item.email, role, assign: true } }, { onSuccess: () => setRole('') }); }}><Label className="grid min-w-52 gap-2">{t.role}<FormSelect name="role" required value={role} onValueChange={setRole}><FormSelectOption value="">{t.selectRole}</FormSelectOption>{catalog.roles.filter(r => r.code !== 'customer' && !item.roleCodes.includes(r.code)).map(r => <FormSelectOption key={r.code} value={r.code}>{r.name}</FormSelectOption>)}</FormSelect></Label><Button disabled={!role || write.isPending}>{t.assign}</Button></form>}
   <details><summary className="cursor-pointer font-medium">{t.permissions}</summary><ul className="mt-3 list-inside list-disc text-sm text-muted-foreground">{item.permissions.map(p => <li key={p}>{p}</li>)}</ul></details>
  </Card>}
 </section>;
}
