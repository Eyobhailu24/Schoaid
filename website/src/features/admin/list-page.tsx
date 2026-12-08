import { requireLocale } from '@/i18n/locale';
import { messages } from '@/i18n/messages';
import { requireAccount,serverApi } from '@/lib/api/server';
import type { Account } from '@/lib/api/types';
import { notFound } from 'next/navigation';
import { ResourceList,type ListColumn,type ListResult } from './components/resource-list';
import { adminUi } from './ui-messages';
export type PageProps = {
    params: Promise<{
        locale: string;
    }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export type AdminResource = 'users' | 'roles' | 'templates' | 'assignments' | 'guides' | 'help' | 'catalog' | 'payment-review' | 'payment-waiting' | 'payment-resolved' | 'reviews' | 'reviews-submitted' | 'reviews-in_review' | 'reviews-completed' | 'prices' | 'plans' | 'adjustments' | 'reconciliation';
export async function AdminListPage({ params, searchParams, resource }: PageProps & {
    resource: AdminResource;
}) {
    const locale = requireLocale((await params).locale), t = adminUi[locale];
    const configs: Record<AdminResource, {
        title: string;
        path: string;
        endpoint: string;
        permission: keyof Account;
        create?: keyof Account;
        columns: (keyof typeof t)[];
        statuses?: string[];
        description?: string;
    }> = {
        users: {
            title: t.users, path: 'accounts', endpoint: '/admin/users', permission: 'support', create: 'manageUsers', columns: ['name', 'email', 'status', 'createdAt'], statuses: ['active', 'suspended', 'deleted']
        },
        roles: {
            title: t.roles, path: 'access/roles', endpoint: '/admin/roles', permission: 'roles', create: 'roles', columns: ['name', 'code', 'description']
        },
        templates: {
            title: t.templates, path: 'access/templates', endpoint: '/admin/templates', permission: 'roles', create: 'roles', columns: ['name', 'code', 'description']
        },
        assignments: {
            title: t.assignments, path: 'access/assignments', endpoint: '/admin/access/users', permission: 'roles', columns: ['name', 'email', 'roles', 'status'], description: t.selectUser
        },
        guides: {
            title: t.guides, path: 'content/guides', endpoint: '/admin/content/guide/list', permission: 'catalog', create: 'edit', columns: ['title', 'locale', 'state'], statuses: ['draft', 'published', 'archived']
        },
        help: {
            title: t.help, path: 'content/help', endpoint: '/admin/content/help/list', permission: 'catalog', create: 'edit', columns: ['title', 'locale', 'state'], statuses: ['draft', 'published', 'archived']
        },
        catalog: {
            title: messages[locale].review, path: 'catalog', endpoint: '/admin/scholarships/list', permission: 'catalog', create: 'edit', columns: ['title', 'provider', 'country', 'cycle', 'state'], statuses: ['draft', 'published', 'archived']
        },
        'payment-review': {
            title: t.review, path: 'payments/needs-review', endpoint: '/admin/payments/list?queue=review', permission: 'payments', columns: ['customer', 'ref', 'status', 'createdAt']
        },
        'payment-waiting': {
            title: t.waiting, path: 'payments/awaiting-proof', endpoint: '/admin/payments/list?queue=waiting', permission: 'payments', columns: ['customer', 'ref', 'status', 'createdAt']
        },
        'payment-resolved': {
            title: t.resolved, path: 'payments/resolved', endpoint: '/admin/payments/list?queue=resolved', permission: 'payments', columns: ['customer', 'ref', 'status', 'createdAt']
        },
        reviews: {
            title: t.reviews, path: 'reviews', endpoint: '/admin/reviews/list', permission: 'reviews', columns: ['student', 'kind', 'status', 'createdAt'], statuses: ['submitted', 'in_review', 'completed']
        },
        'reviews-submitted': {
            title: t.review, path: 'reviews/submitted', endpoint: '/admin/reviews/list?status=submitted', permission: 'reviews', columns: ['student', 'kind', 'createdAt']
        },
        'reviews-in_review': {
            title: t.inReview, path: 'reviews/in-review', endpoint: '/admin/reviews/list?status=in_review', permission: 'reviews', columns: ['student', 'kind', 'createdAt']
        },
        'reviews-completed': {
            title: t.resolved, path: 'reviews/completed', endpoint: '/admin/reviews/list?status=completed', permission: 'reviews', columns: ['student', 'kind', 'createdAt']
        },
        prices: {
            title: t.prices, path: 'billing/prices', endpoint: '/admin/billing/prices/list', permission: 'plans', create: 'plans', columns: ['code', 'market', 'currency', 'provider', 'amount']
        },
        plans: {
            title: t.plans, path: 'billing/plans', endpoint: '/admin/billing/plans/list', permission: 'plans', create: 'plans', columns: ['name', 'code']
        },
        adjustments: {
            title: t.adjustments, path: 'billing/adjustments', endpoint: '/admin/billing/adjustments/list', permission: 'refunds', create: 'refunds', columns: ['ref', 'kind', 'customer', 'amount', 'currency', 'createdAt']
        },
        reconciliation: {
            title: t.reconciliation, path: 'billing/reconciliation', endpoint: '/admin/billing/reconciliation/list', permission: 'refunds', columns: ['ref', 'status', 'createdAt'], statuses: ['open', 'resolved']
        },
    };
    const config = configs[resource], path = `/${locale}/admin/${config.path}`, account = await requireAccount(locale, path);
    if (!account[config.permission])
        notFound();
    const values = await searchParams, query = new URLSearchParams();
    for (const key of ['q', 'sort', 'direction', 'page', 'pageSize', 'status'])
        if (typeof values[key] === 'string')
            query.set(key, values[key]);
    const initial = await serverApi<ListResult>(config.endpoint + (config.endpoint.includes('?') ? '&' : '?') + query, true);
    const columns: ListColumn[] = config.columns.map(key => ({
        key, label: t[key], date: key === 'createdAt' || key === 'startedAt', sortable: !['description', 'roles', 'enabled', 'amount'].includes(key)
    }));
    const basePath = resource.startsWith('payment-') ? `/${locale}/admin/payments` : resource.startsWith('reviews-') ? `/${locale}/admin/reviews` : path;
    return <ResourceList locale={locale} title={config.title} endpoint={config.endpoint} columns={columns} initial={initial} initialQuery={query.toString()} basePath={basePath} create={!!config.create && !!account[config.create]} description={config.description} statuses={config.statuses?.map(value => ({ value, label: t[value as keyof typeof t] ?? value.replaceAll('_', ' ') }))}/>;
}
