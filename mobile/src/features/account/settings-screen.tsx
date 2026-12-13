import { linkTelegram } from './telegram';
import { DateField } from '../../components/ui/date-field';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Action,
  Badge,
  Card,
  Field,
  Hero,
  Loading,
  Notice,
  Screen,
  useStyles,
} from '../../components/ui/elements';
import { Select } from '../../components/ui/select';
import { Toggle } from '../../components/ui/toggle';
import { ConfirmAction } from '../../components/ui/confirm-action';
import { useLocale } from '../../lib/query/provider';
import { useRemote, useSave, useAccount } from '../../lib/query/remote';
import { common } from '../../i18n/common';
import { accountMessages } from '../../i18n/account';
import { countryOptions, timeZones } from '../../i18n/locations';
import { workspaceMessages } from '../../i18n/workspace';
import { useTheme } from '../../theme/provider';
import { accountApi, type Settings, type Profile, type DeviceSession } from './api';
export function SettingsScreen({ section = 'account' }: { section?: string }) {
  const { locale, t: labels } = useLocale(),
    t = common[locale],
    m = accountMessages[locale],
    s = useStyles(),
    account = useAccount();
  return (
    <Screen>
      <Hero title={t.profile} body={m.intro} />
      <View style={s.row}>
        {(['account', 'security', 'study', 'preferences', 'sessions'] as const)
          .filter((x) => x !== 'study' || !account.data?.staff)
          .map((x) => (
            <Action
              key={x}
              label={t[x]}
              outline={x !== section}
              onPress={() => router.push('/account/' + x)}
            />
          ))}
      </View>
      {!account.user ? (
        <Action label={t.signIn} onPress={() => router.push('/(tabs)/account')} />
      ) : section === 'security' ? (
        <Security />
      ) : section === 'sessions' ? (
        <Sessions />
      ) : section === 'study' ? (
        <Study />
      ) : section === 'preferences' ? (
        <Preferences />
      ) : (
        <Identity />
      )}
    </Screen>
  );
}
function Identity() {
  const { locale } = useLocale(),
    t = common[locale],
    m = accountMessages[locale],
    s = useStyles(),
    q = useRemote<Settings>('/account/settings'),
    client = useQueryClient();
  const [name, setName] = useState<string>(),
    [email, setEmail] = useState(''),
    [confirm, setConfirm] = useState(''),
    [message, setMessage] = useState('');
  const mutation = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: (result) => {
      setMessage(typeof result === 'string' ? result : t.saved);
      void client.invalidateQueries({ queryKey: ['account'] });
    },
  });
  const closure = useRemote<{
      requestedAt?: string | null;
      scheduledAt?: string | null;
      status?: string;
    }>('/account/closure'),
    close = useSave('/account/closure'),
    cancel = useSave('/account/closure/cancel');
  if (!q.data)
    return (
      <>
        <Notice error={q.error} />
        {q.isPending && <Loading />}
      </>
    );
  const d = q.data;
  return (
    <>
      <Card>
        <Field label={t.name} value={name ?? d.name} onChangeText={setName} maxLength={100} />
        <Action
          label={m.saveName}
          disabled={mutation.isPending || !(name ?? d.name).trim()}
          onPress={() => mutation.mutate(() => accountApi.saveName((name ?? d.name).trim()))}
        />
      </Card>
      <Card>
        <Text style={s.label}>{t.email}</Text>
        <Text style={s.body}>{d.email}</Text>
        <Badge label={d.emailVerified ? m.verified : m.unverified} />
        {!d.emailVerified && (
          <Action
            label={m.verifyEmail}
            disabled={!d.emailEnabled || mutation.isPending}
            onPress={() =>
              mutation.mutate(async () => {
                await accountApi.verify(d.email);
                return m.verificationSent;
              })
            }
          />
        )}
        <Text style={s.body}>{m.emailHelp}</Text>
        <Field
          label={m.newEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <Field
          label={m.confirmEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          value={confirm}
          onChangeText={setConfirm}
        />
        <Action
          label={m.requestEmail}
          disabled={
            !d.emailEnabled ||
            !d.emailVerified ||
            mutation.isPending ||
            !email.includes('@') ||
            email !== confirm ||
            email === d.email
          }
          onPress={() =>
            mutation.mutate(async () => {
              await accountApi.changeEmail(email.trim());
              return m.emailPending;
            })
          }
        />
      </Card>
      <Notice error={mutation.error} success={message} />
      <Card>
        <Text style={s.label}>{m.closure}</Text>
        <Text style={s.body}>{m.closureCopy}</Text>
        {closure.data?.requestedAt ||
        closure.data?.scheduledAt ||
        closure.data?.status === 'requested' ? (
          <ConfirmAction
            label={m.cancelClosure}
            disabled={cancel.isPending}
            onConfirm={() => cancel.mutate({})}
          />
        ) : (
          <ConfirmAction
            label={m.scheduleClosure}
            description={m.closureCopy}
            destructive
            disabled={close.isPending}
            onConfirm={() => close.mutate({ confirm: true })}
          />
        )}
        <Notice
          error={close.error ?? cancel.error}
          success={
            close.isSuccess ? m.closureScheduled : cancel.isSuccess ? m.closureCancelled : undefined
          }
        />
      </Card>
    </>
  );
}
function Security() {
  const { locale } = useLocale(),
    t = common[locale],
    m = accountMessages[locale],
    s = useStyles(),
    q = useRemote<Settings>('/account/settings'),
    providers = useRemote<{ telegram: boolean }>('/auth-providers', true, false),
    client = useQueryClient();
  const linking = useMutation({
    mutationFn: () => linkTelegram(locale),
    onSuccess: () => client.invalidateQueries({ queryKey: ['account'] }),
  });
  const [current, setCurrent] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [show, setShow] = useState(false);
  const save = useMutation({
      mutationFn: () => accountApi.password(current, password),
      onSuccess: () => {
        setCurrent('');
        setPassword('');
        setConfirm('');
      },
    }),
    reset = useMutation({ mutationFn: () => accountApi.reset(q.data!.email) });
  return (
    <>
      <Card>
        <Text style={s.label}>{m.password}</Text>
        <Text style={s.body}>{m.passwordHelp}</Text>
        {q.data?.hasPassword ? (
          <>
            <Field
              label={t.currentPassword}
              value={current}
              onChangeText={setCurrent}
              secureTextEntry={!show}
              autoCapitalize="none"
              textContentType="password"
            />
            <Field
              label={t.newPassword}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!show}
              autoCapitalize="none"
              maxLength={128}
              textContentType="newPassword"
            />
            <Field
              label={m.confirmPassword}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!show}
              autoCapitalize="none"
            />
            <Toggle label={m.showPassword} value={show} onChange={setShow} />
            <Action
              label={m.updatePassword}
              disabled={
                save.isPending ||
                !current ||
                password.length < 10 ||
                password !== confirm ||
                current === password
              }
              onPress={() => save.mutate()}
            />
          </>
        ) : (
          <Text style={s.body}>{m.noPassword}</Text>
        )}
        <Action
          label={m.forgotPassword}
          outline
          disabled={!q.data?.emailEnabled || reset.isPending}
          onPress={() => reset.mutate()}
        />
        <Notice
          error={save.error ?? reset.error}
          success={
            save.isSuccess ? m.passwordSaved : reset.isSuccess ? m.verificationSent : undefined
          }
        />
      </Card>
      <Card>
        <Text style={s.label}>{m.signInMethods}</Text>
        {q.data?.providers.map((x) => (
          <Text key={x} style={s.body}>
            {x}
          </Text>
        ))}
        {providers.data?.telegram &&
          (q.data?.providers.includes('telegram') ? (
            <Text style={s.body}>{m.telegramConnected}</Text>
          ) : (
            <Action
              label={m.linkTelegram}
              outline
              disabled={!q.data?.emailVerified || linking.isPending}
              onPress={() => linking.mutate()}
            />
          ))}
        <Notice
          error={q.error ?? linking.error}
          success={linking.data ? m.telegramConnected : undefined}
        />
      </Card>
    </>
  );
}
function Sessions() {
  const { locale } = useLocale(),
    t = common[locale],
    m = accountMessages[locale],
    s = useStyles(),
    q = useRemote<DeviceSession[]>('/account/sessions'),
    client = useQueryClient();
  const remove = useMutation({
      mutationFn: accountApi.revoke,
      onSuccess: () => client.invalidateQueries({ queryKey: ['account'] }),
    }),
    others = useSave('/account/sessions/revoke-others');
  return (
    <>
      <Text style={s.body}>{m.sessionsCopy}</Text>
      <ConfirmAction
        label={m.endOthers}
        disabled={others.isPending}
        onConfirm={() => others.mutate({})}
      />
      <Notice error={q.error ?? remove.error ?? others.error} />
      {q.isPending && <Loading />}
      {q.data?.map((x) => (
        <Card key={x.id}>
          <Text style={s.label}>{x.userAgent ?? m.unknownDevice}</Text>
          {x.current && <Badge label={m.currentSession} />}
          <Text style={s.body}>
            {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
              new Date(x.updatedAt),
            )}
          </Text>
          {x.ipAddress && (
            <Text style={s.body}>
              {m.ipAddress}: {x.ipAddress}
            </Text>
          )}
          {!x.current && (
            <ConfirmAction
              label={m.endSession}
              disabled={remove.isPending}
              onConfirm={() => remove.mutate(x.id)}
            />
          )}
        </Card>
      ))}
    </>
  );
}
function Preferences() {
  const { locale, select } = useLocale(),
    t = common[locale],
    q = useRemote<Profile>('/profile'),
    { mode, setMode } = useTheme(),
    save = useSave('/profile/preferences', 'PATCH');
  const [draft, setDraft] = useState<Pick<Profile, 'locale' | 'timeZone' | 'reminders'>>();
  const d = draft ?? q.data;
  if (!d)
    return (
      <>
        <Loading />
        <Notice error={q.error} />
      </>
    );
  const change = (x: Partial<typeof d>) =>
    setDraft({ locale: d.locale, timeZone: d.timeZone, reminders: d.reminders, ...x });
  return (
    <Card>
      <Select
        label={t.language}
        value={d.locale}
        options={[
          { value: 'en', label: t.english },
          { value: 'am', label: t.amharic },
        ]}
        onChange={(x) => change({ locale: x as 'en' | 'am' })}
      />
      <Select
        label={t.timeZone}
        value={d.timeZone}
        options={timeZones.map((value) => ({ value, label: value.replace(/_/g, ' ') }))}
        onChange={(x) => change({ timeZone: String(x) })}
      />
      <Toggle
        label={t.reminders}
        value={d.reminders}
        onChange={(reminders) => change({ reminders })}
      />
      <Select
        label={t.theme}
        value={mode}
        options={(['system', 'light', 'dark'] as const).map((x) => ({ value: x, label: t[x] }))}
        onChange={(x) => setMode(x as 'system' | 'light' | 'dark')}
      />
      <Action
        label={t.save}
        disabled={save.isPending}
        onPress={() =>
          save.mutate(
            { locale: d.locale, timeZone: d.timeZone, reminders: d.reminders },
            { onSuccess: () => select(d.locale) },
          )
        }
      />
      <Notice error={save.error} success={save.isSuccess ? t.saved : undefined} />
    </Card>
  );
}
function Study() {
  const { locale, t: labels } = useLocale(),
    t = common[locale],
    m = accountMessages[locale],
    w = workspaceMessages[locale],
    q = useRemote<Profile>('/profile'),
    save = useSave('/profile/study', 'PATCH');
  const [draft, setDraft] = useState<Profile>();
  const d = draft ?? q.data;
  if (!d)
    return (
      <>
        <Loading />
        <Notice error={q.error} />
      </>
    );
  const change = (x: Partial<Profile>) => setDraft({ ...d, ...x });
  return (
    <Card>
      <Select
        label={w.citizenshipsCountryCodes.replace(' (country codes)', '')}
        value={d.citizenships}
        multiple
        options={countryOptions(locale)}
        onChange={(x) => change({ citizenships: (x as string[]).slice(0, 5) })}
      />
      <Select
        label={w.residenceCountryCode.replace(' code', '')}
        value={d.residence ?? ''}
        options={[{ value: '', label: t.none }, ...countryOptions(locale)]}
        onChange={(x) => change({ residence: String(x) || null })}
      />
      <Select
        label={m.education}
        value={d.education ?? ''}
        options={[
          { value: '', label: t.none },
          { value: 'secondary', label: m.secondary },
          ...(['bachelor', 'master', 'doctorate'] as const).map((x) => ({
            value: x,
            label: labels.degrees[x],
          })),
        ]}
        onChange={(x) => change({ education: String(x) || null })}
      />
      <Select
        label={m.goals}
        value={d.targets}
        multiple
        options={(['bachelor', 'master', 'doctorate'] as const).map((x) => ({
          value: x,
          label: labels.degrees[x],
        }))}
        onChange={(x) => change({ targets: x as string[] })}
      />
      <Field
        label={w.fieldsOfStudySeparatedByCommas}
        value={d.fields.join(', ')}
        onChangeText={(x) =>
          change({
            fields: x
              .split(',')
              .map((v) => v.trim())
              .slice(0, 10),
          })
        }
      />
      {d.tests.map((test, i) => (
        <Card key={i}>
          <Select
            label={m.tests}
            value={test.code}
            options={['IELTS', 'TOEFL', 'DUOLINGO', 'PTE', 'CAMBRIDGE'].map((x) => ({
              value: x,
              label: x,
            }))}
            onChange={(x) =>
              change({ tests: d.tests.map((v, n) => (n === i ? { ...v, code: String(x) } : v)) })
            }
          />
          <Field
            label={m.score}
            value={String(test.score)}
            keyboardType="decimal-pad"
            onChangeText={(x) =>
              change({ tests: d.tests.map((v, n) => (n === i ? { ...v, score: Number(x) } : v)) })
            }
          />
          <DateField
            label={m.testDate}
            value={test.takenOn}
            onChange={(x) =>
              change({ tests: d.tests.map((v, n) => (n === i ? { ...v, takenOn: x } : v)) })
            }
          />
          <Action
            label={t.remove}
            outline
            onPress={() => change({ tests: d.tests.filter((_, n) => n !== i) })}
          />
        </Card>
      ))}
      <Action
        label={m.addTest}
        outline
        disabled={d.tests.length >= 10}
        onPress={() => change({ tests: [...d.tests, { code: 'IELTS', score: 0, takenOn: null }] })}
      />
      <Action
        label={t.save}
        disabled={save.isPending}
        onPress={() => {
          const { residence, education, citizenships, targets, fields, tests } = d;
          save.mutate({
            residence,
            education,
            citizenships,
            targets,
            fields: fields.filter(Boolean),
            tests,
          });
        }}
      />
      <Notice error={save.error} success={save.isSuccess ? t.saved : undefined} />
    </Card>
  );
}
