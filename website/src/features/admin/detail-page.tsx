import { requireLocale } from '@/i18n/locale';
import { requireAccount,serverApi } from '@/lib/api/server';
import { notFound } from 'next/navigation';
import { AccessDetail } from './components/access-detail';
import { UserDetail,type AdminUser } from './components/user-detail';
import type { AccessCatalog } from './types';
export type DetailProps = {
    params: Promise<{
        locale: string;
        id?: string;
    }>;
};
export async function AccessDetailPage({ params, kind, create = false }: DetailProps & {
    kind: 'roles' | 'templates';
    create?: boolean;
}) {
    const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/access/${kind}`);
    if (!account.roles)
        notFound();
    const catalog = await serverApi<AccessCatalog>('/admin/access', true), item = catalog[kind].find(r => r.code === id);
    if (!create && !item)
        notFound();
    return <AccessDetail key={item?.code ?? 'new'} locale={locale} kind={kind} catalog={catalog} item={create ? undefined : item}/>;
}
export async function UserDetailPage({ params, assignment = false, create = false }: DetailProps & {
    assignment?: boolean;
    create?: boolean;
}) {
    const { locale: language, id } = await params, locale = requireLocale(language), account = await requireAccount(locale, `/${locale}/admin/${assignment ? 'access/assignments' : 'accounts'}`);
    if (assignment ? !account.roles : !account.support || create && !account.manageUsers)
        notFound();
    const [initial, catalog] = await Promise.all([create ? undefined : serverApi<AdminUser>((assignment ? '/admin/access/users/' : '/admin/users/') + encodeURIComponent(id!), true), account.roles ? serverApi<AccessCatalog>('/admin/access', true) : undefined]);
    return <UserDetail key={initial?.id ?? 'new'} locale={locale} initial={initial} assignment={assignment} catalog={catalog}/>;
}
