import { useState } from 'react';
import { Text } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Action, Card, Loading, Notice, useStyles } from '../../components/ui/elements';
import { Select } from '../../components/ui/select';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { useRemote, useAccount } from '../../lib/query/remote';
import { api } from '../../lib/api/client';
import { useLocale } from '../../lib/query/provider';
import { adminUi } from '../../i18n/admin';
import { SchemaForm } from './schema-form';
import type { Data } from './schema';
type Role = { code: string; name: string; description: string; permissions: string[] };
export type AccessCatalog = { roles: Role[]; templates: Role[] };
export function AccessEditor({
  kind,
  item,
  onSuccess,
}: {
  kind: 'roles' | 'templates';
  item?: Data;
  onSuccess?: (result: Data, input: Data) => void;
}) {
  const { locale } = useLocale(),
    t = adminUi[locale],
    s = useStyles(),
    catalog = useRemote<AccessCatalog>('/admin/access'),
    [template, setTemplate] = useState('');
  const selected = catalog.data?.templates.find((x) => x.code === template);
  if (item && ['admin', 'customer'].includes(String(item.code)))
    return (
      <Card>
        <Text style={s.label}>{t.builtIn}</Text>
        <Text style={s.body}>{t.builtInHelp}</Text>
      </Card>
    );
  return (
    <>
      {!item && (
        <Select
          label={t.fromTemplate}
          value={template}
          options={[
            { value: '', label: t.scratch },
            ...(catalog.data?.templates.map((x) => ({ value: x.code, label: x.name })) ?? []),
          ]}
          onChange={(x) => setTemplate(String(x))}
        />
      )}
      <SchemaForm
        key={template}
        method={item ? 'PUT' : 'POST'}
        path={'/admin/' + kind}
        initial={
          item ??
          (selected
            ? {
                name: selected.name,
                description: selected.description,
                permissions: selected.permissions,
              }
            : { permissions: [] })
        }
        onSuccess={onSuccess}
      />
    </>
  );
}
export function AssignmentEditor({ user }: { user: Data }) {
  const { locale } = useLocale(),
    t = adminUi[locale],
    s = useStyles(),
    account = useAccount(),
    client = useQueryClient(),
    catalog = useRemote<AccessCatalog>('/admin/access'),
    [role, setRole] = useState('');
  const write = useMutation({
    mutationFn: ({ role, assign }: { role: string; assign: boolean }) =>
      api('/admin/assignments', {
        method: 'PUT',
        body: JSON.stringify({ email: user.email, role, assign }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['account'] }),
  });
  return (
    <Card>
      <Text style={s.title}>{String(user.name ?? '')}</Text>
      <Text style={s.body}>{String(user.email ?? '')}</Text>
      {((user.roleCodes as string[]) ?? [])
        .filter((x) => x !== 'customer')
        .map((code) => (
          <ConfirmAction
            key={code}
            label={
              t.revoke + ': ' + (catalog.data?.roles.find((x) => x.code === code)?.name ?? code)
            }
            disabled={!account.data?.assignRoles || write.isPending}
            onConfirm={() => write.mutate({ role: code, assign: false })}
          />
        ))}
      <Select
        label={t.selectRole}
        value={role}
        options={
          catalog.data?.roles
            .filter((x) => x.code !== 'customer')
            .map((x) => ({ value: x.code, label: x.name })) ?? []
        }
        onChange={(x) => setRole(String(x))}
      />
      <Action
        label={t.assign}
        disabled={!account.data?.assignRoles || !role || write.isPending}
        onPress={() => write.mutate({ role, assign: true })}
      />
      <Notice
        error={write.error ?? catalog.error}
        success={write.isSuccess ? t.saved : undefined}
      />
    </Card>
  );
}
