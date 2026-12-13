import { MediaWorkspace } from '../teaching-media/media-workspace';
import { mediaMessages } from '../../i18n/media';
import { SignOut } from '../account/sign-out';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Action,
  Badge,
  Card,
  Hero,
  Loading,
  Notice,
  Screen,
  useStyles,
} from '../../components/ui/elements';
import { RecordList } from '../../components/ui/record-list';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { useAccount, useRemote } from '../../lib/query/remote';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
import { api } from '../../lib/api/client';
import { openHelpfulLink } from '../../lib/api/navigation';
import { adminLabel } from './labels';
import { collections, replaceId, type Collection, type Operation } from './config';
import { RecordDetails } from './record-details';
import { SchemaForm } from './schema-form';
import { concrete, schemaFor, type Data } from './schema';
import { AccessEditor, AssignmentEditor, type AccessCatalog } from './access-editor';
import { RoadmapEditor } from './roadmap-editor';
export function AdminHome() {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    account = useAccount();
  const groups = [
    ...new Set(collections.map((x) => (x.route.includes('/') ? x.route.split('/')[0] : x.route))),
  ];
  return (
    <Screen>
      <Hero title={t.admin} body={account.user?.name} />
      {groups.map((group) => {
        const items = collections.filter(
          (x) =>
            (x.route === group || x.route.startsWith(group + '/')) && account.data?.[x.permission],
        );
        if (!items.length) return null;
        return (
          <Card key={group}>
            <Text style={s.title}>{adminLabel(locale, group)}</Text>
            {items.map((x) => (
              <Action
                key={x.route}
                label={adminLabel(locale, x.label)}
                outline
                icon="arrow-forward"
                onPress={() => router.push('/admin/' + x.route)}
              />
            ))}
          </Card>
        );
      })}
      <Card>
        <Action label={t.profile} outline onPress={() => router.push('/profile')} />
        <Action label={t.mySpace} outline onPress={() => router.push('/(tabs)/account')} />
        <SignOut />
      </Card>
    </Screen>
  );
}
export function AdminRoute({ segments }: { segments: string[] }) {
  const path = segments.join('/'),
    collection = [...collections]
      .sort((a, b) => b.route.length - a.route.length)
      .find((x) => path === x.route || path.startsWith(x.route + '/'));
  const { locale } = useLocale(),
    t = common[locale],
    account = useAccount();
  if (!collection || !account.data?.[collection.permission])
    return (
      <Screen>
        <Notice error={t.accessDenied} />
      </Screen>
    );
  const rest = path.slice(collection.route.length).split('/').filter(Boolean);
  if (rest[0] === 'new')
    return <OperationScreen collection={collection} operation={collection.create} />;
  if (collection.list && !rest.length) return <AdminList collection={collection} />;
  const id = collection.list ? rest[0] : undefined,
    action = collection.list ? rest[1] : rest[0];
  if (
    collection.mode === 'roadmaps' &&
    id &&
    ['stages', 'sources', 'media', 'history', 'preview'].includes(action)
  )
    return <RoadmapEditor id={id} section={action} parts={rest.slice(2)} />;
  if(collection.mode==='content'&&collection.kind==='guide'&&id&&action==='media'){const [slug,language]=id.split('~');return <MediaWorkspace endpoint={'/admin/content/guide/'+encodeURIComponent(slug)+'/'+language+'/media'} base={'/admin/'+collection.route+'/'+encodeURIComponent(id)+'/media'} selected={rest[2]} canEdit={!!account.data?.edit}/>;}
  if (collection.mode === 'content' && id && action === 'history')
    return <ContentHistory collection={collection} id={id} revision={rest[2]} />;
  return <AdminRecord key={path} collection={collection} id={id} action={action} />;
}
function AdminList({ collection: c }: { collection: Collection }) {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    account = useAccount();
  return (
    <RecordList<Data>
      title={adminLabel(locale, c.label)}
      path={c.list!}
      search
      sorts={c.sorts?.map((x) => ({ value: x, label: adminLabel(locale, x) }))}
      statuses={c.statuses?.map((x) => ({ value: x, label: adminLabel(locale, x) }))}
      header={
        <View style={{ gap: 12 }}>
          {c.create && account.data?.[c.create.permission] && (
            <Action
              label={t.add}
              icon="add"
              onPress={() => router.push('/admin/' + c.route + '/new')}
            />
          )}
          <SectionLinks collection={c} />
          {c.route === 'roadmaps/coverage' &&
            c.actions
              ?.filter((x) => account.data?.[x.permission])
              .map((x) => (
                <Action
                  key={x.key}
                  label={adminLabel(locale, x.key)}
                  outline
                  onPress={() => router.push('/admin/' + c.route + '/' + x.key)}
                />
              ))}
        </View>
      }
      idOf={(x) => String(x.id)}
      renderItem={(x) => (
        <Card>
          <Action
            label={String(
              x.title ?? x.name ?? x.label ?? x.ref ?? adminLabel(locale, String(x.kind ?? x.id)),
            )}
            outline
            icon="arrow-forward"
            onPress={() =>
              router.push(
                '/admin/' +
                  (c.route === 'roadmaps/coverage' ? 'catalog' : c.route) +
                  '/' +
                  encodeURIComponent(String(x.id)),
              )
            }
          />
          {!!x.email && <Text style={s.body}>{String(x.email)}</Text>}
          {!!(x.state ?? x.status) && (
            <Badge label={adminLabel(locale, String(x.state ?? x.status))} />
          )}
        </Card>
      )}
    />
  );
}
function SectionLinks({ collection: c }: { collection: Collection }) {
  const { locale } = useLocale(),
    account = useAccount(),
    s = useStyles(),
    area = c.route.split('/')[0],
    siblings = c.route.includes('/')
      ? collections.filter(
          (x) =>
            x.route.startsWith(area + '/') && x.route !== c.route && account.data?.[x.permission],
        )
      : [];
  return (
    <View style={s.row}>
      {siblings.map((x) => (
        <Action
          key={x.route}
          compact
          label={adminLabel(locale, x.label)}
          outline
          onPress={() => router.push('/admin/' + x.route)}
        />
      ))}
      <Action label={common[locale].admin} compact outline onPress={() => router.push('/admin')} />
    </View>
  );
}
function readPath(c: Collection, id?: string) {
  if (c.mode === 'content') {
    const [slug, locale] = String(id).split('~');
    return c.read + '?' + new URLSearchParams({ kind: c.kind!, slug, locale: locale ?? 'en' });
  }
  return replaceId(c.read ?? '', id);
}
function AdminRecord({
  collection: c,
  id,
  action,
}: {
  collection: Collection;
  id?: string;
  action?: string;
}) {
  const { locale } = useLocale(),
    t = common[locale],
    account = useAccount(),
    s = useStyles(),
    q = useRemote<Data | AccessCatalog>(readPath(c, id), !!c.read);
  let data = q.data as Data | undefined;
  if (c.mode === 'roles' || c.mode === 'templates')
    data = (q.data as AccessCatalog | undefined)?.[c.mode].find((x) => x.code === id) as
      | Data
      | undefined;
  if (c.route === 'roadmaps/coverage' && id) {
    const operation = c.actions?.find((x) => x.key === id);
    return <OperationScreen collection={c} operation={operation} />;
  }
  if (!data)
    return (
      <Screen>
        <Notice error={q.error} />
        {q.isPending ? <Loading /> : <Action label={t.retry} onPress={() => void q.refetch()} />}
      </Screen>
    );
  const operation = action === 'edit' ? c.edit : c.actions?.find((x) => x.key === action);
  if (operation)
    return <OperationScreen collection={c} operation={operation} id={id} item={data} />;
  return (
    <Screen>
      <Hero title={String(data.title ?? data.name ?? adminLabel(locale, c.label))} />
      <SectionLinks collection={c} />
      {c.mode==='content'&&c.kind==='guide'&&id&&<Action label={mediaMessages[locale].media} outline onPress={()=>router.push('/admin/'+c.route+'/'+encodeURIComponent(id)+'/media')}/>}
      {c.mode === 'assignments' ? (
        <AssignmentEditor user={data} />
      ) : (
        <>
          <Card>
            <RecordDetails
              data={
                c.mode === 'roadmaps'
                  ? {
                      title: data.title,
                      state: data.state,
                      locale: data.locale,
                      country: data.country,
                      summary: (data.draft as Data)?.summary,
                    }
                  : c.route === 'users'
                    ? {
                        name: data.name,
                        email: data.email,
                        status: data.status,
                        verified: data.verified ?? data.emailVerified,
                      }
                    : data
              }
            />
          </Card>
          {c.edit && account.data?.[c.edit.permission] && (
            <Action
              label={t.edit}
              icon="create-outline"
              onPress={() =>
                router.push(
                  '/admin/' + c.route + (id ? '/' + encodeURIComponent(id) : '') + '/edit',
                )
              }
            />
          )}
          {c.actions
            ?.filter(
              (x) =>
                account.data?.[x.permission] &&
                (x.key !== 'runNow' || (id === 'discovery_scan' && account.data.publish)) &&
                (x.key !== 'retry' || data.status === 'failed' || data.status === 'retrying') &&
                (!['roles', 'templates'].includes(c.mode ?? '') ||
                  !['admin', 'customer'].includes(String(data.code))),
            )
            .map((x) => (
              <Action
                key={x.key}
                label={adminLabel(locale, x.key)}
                outline
                destructive={x.destructive}
                onPress={() =>
                  router.push(
                    '/admin/' + c.route + (id ? '/' + encodeURIComponent(id) : '') + '/' + x.key,
                  )
                }
              />
            ))}
          {c.route === 'users' && account.data?.roles && (
            <Action
              label={t.permissions}
              outline
              onPress={() => router.push('/admin/access/assignments/' + id)}
            />
          )}
          {c.mode === 'content' && (
            <Action
              label={t.history}
              outline
              onPress={() =>
                router.push('/admin/' + c.route + '/' + encodeURIComponent(id!) + '/history')
              }
            />
          )}
          {c.mode === 'roadmaps' &&
            ['stages', 'sources', 'media', 'history', 'preview'].map((x) => (
              <Action
                key={x}
                label={adminLabel(locale, x)}
                outline
                onPress={() => router.push('/admin/' + c.route + '/' + id + '/' + x)}
              />
            ))}
        </>
      )}
      <Notice error={q.error} />
    </Screen>
  );
}
function initialInput(
  c: Collection,
  operation: Operation,
  item: Data | undefined,
  locale: string,
): Data {
  if (operation.initial) return { ...operation.initial };
  if (!item) return c.mode === 'content' ? { kind: c.kind, content: { locale } } : { locale };
  if (c.route === 'catalog' && operation.key === 'edit') {
    const d = (item.pending as Data) ?? item;
    const translations = (d.translations as Data) ?? {};
    return {
      ...d,
      en: d.en ?? translations.en,
      am: d.am ?? translations.am,
      ...Object.fromEntries(
        ['applicationUrl', 'opensOn', 'deadline', 'eligibilityRules']
          .filter((k) => d[k] === null)
          .map((k) => [k, undefined]),
      ),
    };
  }
  if (c.mode === 'content') {
    if (operation.key === 'archive') return { kind: c.kind, slug: item.slug, locale: item.locale };
    if (operation.key === 'publish') return item;
    return { kind: c.kind, content: item };
  }
  if (c.route === 'billing/allowances') return item.reviews as Data;
  if (c.route === 'roadmaps' && operation.key === 'edit')
    return { ...(item.draft as Data), version: item.version };
  if (c.route === 'discovery/candidates' && operation.key === 'createDraft')
    return { draft: item.proposed };
  return item;
}
function OperationScreen({
  collection: c,
  operation,
  id,
  item,
}: {
  collection: Collection;
  operation?: Operation;
  id?: string;
  item?: Data;
}) {
  const { locale } = useLocale(),
    t = common[locale],
    account = useAccount(),
    s = useStyles(),
    [result, setResult] = useState<Data>();
  if (!operation || !account.data?.[operation.permission])
    return (
      <Screen>
        <Notice error={t.accessDenied} />
      </Screen>
    );
  const path = replaceId(operation.path, id),
    initial = initialInput(c, operation, item, locale);
  const success = (result: Data, input: Data) => {
    setResult(result);
    if (operation.key === 'new') {
      const newId =
        result.id ??
        (result.slug ? String(result.slug) + '~' + String(result.locale ?? locale) : null);
      if (newId) router.replace('/admin/' + c.route + '/' + encodeURIComponent(String(newId)));
    }
  };
  if (c.mode === 'roadmaps' && (operation.key === 'edit' || operation.key === 'new'))
    return <RoadmapEditor id={id} />;
  const contentDelete =
    c.mode === 'content' && operation.method === 'DELETE'
      ? path +
        '?' +
        new URLSearchParams({
          kind: c.kind!,
          slug: String(item!.slug),
          locale: String(item!.locale),
        })
      : path;
  return (
    <Screen>
      <Hero title={adminLabel(locale, operation.key) + ' · ' + adminLabel(locale, c.label)} />
      {operation.download ? (
        <DownloadAction path={path} />
      ) : c.mode === 'roles' || c.mode === 'templates' ? (
        operation.method === 'DELETE' ? (
          <ExecuteAction path={path} method={operation.method} body={{}} destructive />
        ) : (
          <AccessEditor
            kind={c.mode}
            item={operation.key === 'new' ? undefined : item}
            onSuccess={success}
          />
        )
      ) : operation.destructive ? (
        <ExecuteAction
          path={contentDelete}
          method={operation.method}
          body={initial}
          destructive
          onSuccess={() => router.replace('/admin/' + c.route)}
        />
      ) : (
        <SchemaForm
          key={path}
          method={operation.method}
          path={path}
          contractPath={operation.path}
          initial={initial}
          onSuccess={success}
          recordPaths={c.mode==='content'&&c.kind==='guide'&&item?.slug?{mediaId:'/admin/content/guide/'+String(item.slug)+'/'+String(item.locale)+'/media/list?status=ready'}:{}}
          locked={
            c.route === 'billing/prices' && item
              ? ['planCode', 'currency', 'provider', 'amount', 'months', 'providerRef']
              : operation.initial
                ? Object.keys(operation.initial)
                : []
          }
        />
      )}
      {result && (
        <Card>
          <RecordDetails data={result} />
        </Card>
      )}
      <Action label={t.admin} outline onPress={() => router.push('/admin/' + c.route)} />
    </Screen>
  );
}
function ExecuteAction({
  path,
  method,
  body,
  destructive,
  onSuccess,
}: {
  path: string;
  method: string;
  body: Data;
  destructive?: boolean;
  onSuccess?: () => void;
}) {
  const { locale } = useLocale(),
    t = common[locale],
    client = useQueryClient(),
    write = useMutation({
      mutationFn: () =>
        api(path, { method, body: method === 'DELETE' ? undefined : JSON.stringify(body) }),
      onSuccess: async () => {
        await Promise.all([
          client.invalidateQueries({ queryKey: ['account'] }),
          client.invalidateQueries({ queryKey: ['public'] }),
        ]);
        onSuccess?.();
      },
    });
  return (
    <>
      <ConfirmAction
        label={t.confirm}
        destructive={destructive}
        disabled={write.isPending}
        onConfirm={() => write.mutate()}
      />
      <Notice error={write.error} success={write.isSuccess ? t.success : undefined} />
    </>
  );
}
function DownloadAction({ path }: { path: string }) {
  const { locale } = useLocale(),
    t = common[locale],
    download = useMutation({
      mutationFn: async () => {
        const result = await api<{ url: string }>(path);
        await openHelpfulLink(result.url);
      },
    });
  return (
    <>
      <Action label={t.open} disabled={download.isPending} onPress={() => download.mutate()} />
      <Notice error={download.error} />
    </>
  );
}
function ContentHistory({
  collection: c,
  id,
  revision,
}: {
  collection: Collection;
  id: string;
  revision?: string;
}) {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    [slug, language] = id.split('~'),
    params = new URLSearchParams({ kind: c.kind!, slug, locale: language });
  const q = useRemote<Data>('/admin/content/item?' + params + '&revision=' + revision, !!revision);
  if (revision)
    return (
      <Screen>
        <Notice error={q.error} />
        {q.data ? <RecordDetails data={q.data} /> : <Loading />}
      </Screen>
    );
  return (
    <RecordList<Data>
      title={t.history}
      path={'/admin/content/history?' + params}
      search
      sorts={['revision', 'title', 'state'].map((value) => ({
        value,
        label: adminLabel(locale, value),
      }))}
      idOf={(x) => String(x.id)}
      renderItem={(x) => (
        <Card>
          <Action
            label={String(x.title)}
            outline
            onPress={() =>
              router.push(
                '/admin/' + c.route + '/' + encodeURIComponent(id) + '/history/' + x.revision,
              )
            }
          />
          <Badge label={adminLabel(locale, String(x.state))} />
        </Card>
      )}
    />
  );
}
