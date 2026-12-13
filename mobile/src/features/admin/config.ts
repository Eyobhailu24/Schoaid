import type { Account } from '../../lib/api/types';
import type { Data } from './schema';
export type Capability = keyof Omit<Account, 'id' | 'name' | 'email' | 'image'>;
export type Operation = {
  key: string;
  method: string;
  path: string;
  permission: Capability;
  initial?: Data;
  destructive?: boolean;
  download?: boolean;
};
export type Collection = {
  route: string;
  label: string;
  permission: Capability;
  list?: string;
  read?: string;
  sorts?: string[];
  statuses?: string[];
  create?: Operation;
  edit?: Operation;
  actions?: Operation[];
  mode?: 'roles' | 'templates' | 'content' | 'assignments' | 'roadmaps';
  kind?: string;
};
const op = (
  key: string,
  method: string,
  path: string,
  permission: Capability,
  extra: Partial<Operation> = {},
): Operation => ({ key, method, path, permission, ...extra });
export const collections: Collection[] = [
  {
    route: 'catalog',
    label: 'catalog',
    permission: 'catalog',
    list: '/admin/scholarships/list',
    read: '/admin/scholarships/:id',
    sorts: ['title', 'provider', 'country', 'cycle', 'state'],
    statuses: ['draft', 'published', 'archived'],
    create: op('new', 'POST', '/admin/scholarships', 'edit'),
    edit: op('edit', 'PUT', '/admin/scholarships/:id', 'edit'),
    actions: [
      op('publish', 'POST', '/admin/scholarships/:id/publish', 'publish'),
      op('archive', 'POST', '/admin/scholarships/:id/archive', 'publish'),
      op('restore', 'POST', '/admin/scholarships/:id/restore', 'publish'),
      op('deadline', 'PUT', '/admin/scholarships/:id/deadline', 'publish'),
      op('delete', 'DELETE', '/admin/scholarships/:id', 'edit', { destructive: true }),
    ],
  },
  {
    route: 'users',
    label: 'users',
    permission: 'support',
    list: '/admin/users',
    read: '/admin/users/:id',
    sorts: ['name', 'email', 'createdAt', 'status'],
    statuses: ['active', 'suspended', 'deleted'],
    create: op('new', 'POST', '/admin/users', 'manageUsers'),
    edit: op('edit', 'PATCH', '/admin/users/:id', 'manageUsers'),
    actions: ['suspend', 'reactivate', 'revoke-sessions', 'delete'].map((action) =>
      op(action, 'POST', '/admin/users/:id/actions', 'manageUsers', {
        initial: { action, confirmed: true },
        destructive: action === 'delete',
      }),
    ),
  },
  ...(['roles', 'templates'] as const).map((kind) => ({
    route: 'access/' + kind,
    label: kind,
    permission: 'roles' as const,
    list: '/admin/' + kind,
    read: '/admin/access',
    sorts: ['name', 'code'],
    mode: kind,
    create: op('new', 'POST', '/admin/' + kind, 'roles'),
    edit: op('edit', 'PUT', '/admin/' + kind, 'roles'),
    actions: [op('delete', 'DELETE', '/admin/' + kind + '/:id', 'roles', { destructive: true })],
  })),
  {
    route: 'access/assignments',
    label: 'assignments',
    permission: 'roles',
    mode: 'assignments',
    list: '/admin/access/users',
    read: '/admin/access/users/:id',
    sorts: ['name', 'email', 'createdAt', 'status'],
  },
  ...(['guide', 'help'] as const).map((kind) => ({
    route: 'content/' + (kind === 'guide' ? 'guides' : 'help'),
    label: kind === 'guide' ? 'guides' : 'help',
    permission: 'catalog' as const,
    kind,
    mode: 'content' as const,
    list: '/admin/content/' + kind + '/list',
    read: '/admin/content/item',
    sorts: ['title', 'locale', 'state'],
    statuses: ['draft', 'published', 'archived'],
    create: op('new', 'POST', '/admin/content/drafts', 'edit'),
    edit: op('edit', 'PUT', '/admin/content/draft', 'edit'),
    actions: [
      op('publish', 'POST', kind === 'guide' ? '/admin/guides' : '/admin/help', 'publish'),
      op('archive', 'POST', '/admin/content/archive', 'publish'),
      op('delete', 'DELETE', '/admin/content/item', 'publish', { destructive: true }),
    ],
  })),
  ...(['review', 'waiting', 'resolved'] as const).map((queue) => ({
    route: 'payments/' + queue,
    label: queue,
    permission: 'payments' as const,
    list: '/admin/payments/list?queue=' + queue,
    read: '/admin/payments/:id',
    sorts: ['customer', 'ref', 'createdAt', 'status'],
    actions: [
      op('proof', 'GET', '/admin/payments/:id/receipt', 'paymentEvidence', { download: true }),
      op('decision', 'POST', '/admin/payments/:id/decision', 'paymentDecision'),
    ],
  })),
  {
    route: 'reviews',
    label: 'reviews',
    permission: 'reviews',
    list: '/admin/reviews/list',
    read: '/admin/reviews/:id',
    sorts: ['student', 'kind', 'status', 'createdAt'],
    statuses: ['submitted', 'in_review', 'completed'],
    edit: op('edit', 'PATCH', '/admin/reviews/:id', 'manageReviews'),
    actions: [
      op('file', 'GET', '/admin/reviews/:id/file', 'reviewFiles', { download: true }),
      op('respond', 'POST', '/admin/reviews/:id/respond', 'reviewRespond'),
      op('delete', 'DELETE', '/admin/reviews/:id', 'manageReviews', { destructive: true }),
    ],
  },
  ...(['plans', 'prices', 'adjustments', 'reconciliation', 'orders'] as const).map((kind) => ({
    route: 'billing/' + kind,
    label: kind,
    permission: (['plans', 'prices'].includes(kind) ? 'plans' : 'refunds') as Capability,
    list: '/admin/billing/' + kind + '/list',
    read: '/admin/billing/' + kind + '/:id',
    sorts:
      kind === 'plans'
        ? ['name', 'code']
        : kind === 'prices'
          ? ['name', 'market', 'currency', 'provider', 'months']
          : kind === 'adjustments'
            ? ['ref', 'kind', 'customer', 'currency', 'createdAt']
            : ['ref', 'createdAt'],
    ...(['plans', 'prices'].includes(kind)
      ? {
          create: op('new', 'POST', '/admin/billing/' + kind, 'plans'),
          edit: op('edit', 'PUT', '/admin/billing/' + kind, 'plans'),
          actions: [
            op('delete', 'DELETE', '/admin/billing/' + kind + '/:id', 'plans', {
              destructive: true,
            }),
          ],
        }
      : kind === 'adjustments'
        ? { create: op('new', 'POST', '/admin/billing/adjustments', 'refunds') }
        : kind === 'reconciliation'
          ? { edit: op('edit', 'POST', '/admin/billing/reconciliation/:id', 'refunds') }
          : {}),
  })),
  {
    route: 'billing/allowances',
    label: 'allowances',
    permission: 'plans',
    read: '/admin/billing/settings',
    edit: op('edit', 'PUT', '/admin/billing/allowances', 'plans'),
  },
  ...(['candidates', 'sources', 'runs'] as const).map((kind) => ({
    route: 'discovery/' + kind,
    label: kind,
    permission: 'catalog' as const,
    list: '/admin/discovery/' + kind + '/list',
    read: '/admin/discovery/' + kind + '/:id',
    sorts:
      kind === 'sources'
        ? ['label', 'url', 'createdAt']
        : kind === 'runs'
          ? ['startedAt', 'status', 'checked', 'errors']
          : ['title', 'source', 'status', 'createdAt'],
    ...(kind === 'sources'
      ? {
          create: op('new', 'PUT', '/admin/discovery/sources', 'publish'),
          edit: op('edit', 'PUT', '/admin/discovery/sources/:id', 'publish'),
          actions: [
            op('delete', 'DELETE', '/admin/discovery/sources/:id', 'publish', {
              destructive: true,
            }),
          ],
        }
      : kind === 'candidates'
        ? {
            actions: [
              op('createDraft', 'POST', '/admin/discovery/:id/decision', 'edit'),
              op('dismiss', 'POST', '/admin/discovery/:id/decision', 'edit', {
                initial: {},
                destructive: true,
              }),
              op('delete', 'DELETE', '/admin/discovery/candidates/:id', 'publish', {
                destructive: true,
              }),
            ],
          }
        : {}),
  })),
  {
    route: 'knowledge/overview',
    label: 'overview',
    permission: 'knowledge',
    read: '/admin/knowledge',
  },
  {
    route: 'knowledge/articles',
    label: 'articles',
    permission: 'knowledge',
    list: '/admin/knowledge/articles/list',
    read: '/admin/knowledge/articles/:id',
    sorts: ['title', 'locale', 'revision', 'publishedAt', 'status'],
    actions: [op('reindex', 'POST', '/admin/knowledge/articles/:id/reindex', 'manageKnowledge')],
  },
  {
    route: 'knowledge/platform',
    label: 'platform',
    permission: 'knowledge',
    list: '/admin/knowledge/platform/list',
    read: '/admin/knowledge/platform/:id',
    sorts: ['title', 'locale', 'state', 'updatedAt'],
    statuses: ['draft', 'published', 'archived'],
    create: op('new', 'POST', '/admin/knowledge/platform', 'manageKnowledge'),
    edit: op('edit', 'PUT', '/admin/knowledge/platform/:id', 'manageKnowledge'),
    actions: ['publish', 'archive', 'delete'].map((action) =>
      op(action, 'POST', '/admin/knowledge/platform/:id/' + action, 'manageKnowledge', {
        destructive: action === 'delete',
      }),
    ),
  },
  {
    route: 'knowledge/playground',
    label: 'playground',
    permission: 'knowledge',
    create: op('test', 'POST', '/admin/knowledge/playground', 'knowledge'),
  },
  {
    route: 'knowledge/settings',
    label: 'settings',
    permission: 'knowledge',
    read: '/admin/knowledge/settings',
    edit: op('edit', 'PUT', '/admin/knowledge/settings', 'manageKnowledge'),
  },
  {
    route: 'automation/overview',
    label: 'overview',
    permission: 'automation',
    read: '/admin/automation',
  },
  ...(['tasks', 'jobs', 'runs'] as const).map((kind) => ({
    route: 'automation/' + kind,
    label: kind,
    permission: 'automation' as const,
    list: '/admin/automation/' + kind + '/list',
    read: '/admin/automation/' + kind + '/:id',
    sorts:
      kind === 'tasks'
        ? ['kind', 'status', 'startedAt']
        : kind === 'jobs'
          ? ['runAt', 'kind', 'status', 'attempts', 'completedAt']
          : ['startedAt', 'kind', 'status', 'completedAt'],
    ...(kind === 'jobs'
      ? { actions: [op('retry', 'POST', '/admin/automation/jobs/:id/retry', 'manageAutomation')] }
      : kind === 'tasks'
        ? {
            actions: [
              op(
                'runNow',
                'POST',
                '/admin/automation/tasks/discovery_scan/run',
                'manageAutomation',
              ),
            ],
          }
        : {}),
  })),
  {
    route: 'automation/schedules',
    label: 'schedules',
    permission: 'automation',
    read: '/admin/automation/schedules',
    edit: op('edit', 'PUT', '/admin/automation/schedules', 'manageAutomation'),
  },
  {
    route: 'integrations',
    label: 'integrations',
    permission: 'roles',
    list: '/admin/integrations/list',
    read: '/admin/integrations',
    sorts: ['name', 'status'],
  },
  {
    route: 'roadmaps',
    label: 'list',
    permission: 'roadmaps',
    mode: 'roadmaps',
    list: '/admin/roadmaps/list',
    read: '/admin/roadmaps/:id',
    sorts: ['title', 'locale', 'country', 'state', 'updatedAt'],
    statuses: ['draft', 'in_review', 'published', 'archived'],
    create: op('new', 'POST', '/admin/roadmaps', 'editRoadmaps'),
    edit: op('edit', 'PUT', '/admin/roadmaps/:id', 'editRoadmaps'),
    actions: ['review', 'publish', 'archive', 'duplicate', 'delete', 'check-sources', 'draft'].map(
      (action) =>
        op(
          action,
          'POST',
          '/admin/roadmaps/:id/' + action,
          action === 'publish' || action === 'archive' ? 'publishRoadmaps' : 'editRoadmaps',
          { destructive: action === 'delete' },
        ),
    ),
  },
  {
    route: 'roadmaps/coverage',
    label: 'coverage',
    permission: 'roadmaps',
    list: '/admin/roadmaps/coverage',
    sorts: ['title', 'country', 'cycle'],
    actions: [
      op('prepare', 'POST', '/admin/roadmaps/prepare', 'editRoadmaps'),
      op('template', 'POST', '/admin/roadmaps/template', 'editRoadmaps'),
    ],
  },
];
export function replaceId(path: string, id?: string) {
  return path.replace(':id', encodeURIComponent(id ?? ''));
}
