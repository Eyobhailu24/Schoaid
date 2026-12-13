import { common } from '../../i18n/common';
import type { Page } from '../../lib/api/pagination';
import { useTheme } from '../../theme/provider';
import { useEffect, useState } from 'react';
import { useAccount } from '../../lib/query/remote';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Action,
  Card,
  Field,
  Hero,
  Loading,
  Screen,
  useStyles,
} from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { auth } from '../../lib/api/auth';
import { api } from '../../lib/api/client';
import { signInTelegram } from './telegram';
import type { Review } from '../../lib/api/types';

export function SignInScreen() {
  const account = useAccount();
  useEffect(() => {
    if (account.data) router.replace(account.data.staff ? '/admin' : '/(tabs)/account');
  }, [account.data]);
  const styles = useStyles();
  const { mode, setMode } = useTheme();
  const [otp, setOtp] = useState(''),
    [sent, setSent] = useState(false);
  const { locale, select, t } = useLocale();
  const session = auth.useSession();
  const user = session.data?.user;
  const client = useQueryClient();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const providers = useQuery({
    queryKey: ['providers'],
    queryFn: ({ signal }) =>
      api<{
        apple: boolean;
        google: boolean;
        facebook: boolean;
        telegram: boolean;
        emailPassword: boolean;
        emailOtp: boolean;
      }>('/auth-providers', { signal }),
  });
  const billing = useQuery({
    queryKey: ['account', user?.id, 'billing'],
    queryFn: ({ signal }) =>
      api<{ access: { active: boolean } }>('/billing?pageSize=1', { signal }),
    enabled: !!user,
  });
  const reviews = useQuery({
    queryKey: ['account', user?.id, 'reviews-preview'],
    queryFn: ({ signal }) => api<Page<Review>>('/review-requests?pageSize=3', { signal }),
    enabled: !!user,
  });
  async function sign(action: () => Promise<{ error?: { message?: string } | null }>) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const result = await action();
      if (result.error) throw new Error(result.error.message ?? t.error);
      setPassword('');
    } catch (e) {
      setNotice(e instanceof Error ? e.message : t.error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Screen>
      <Hero title={user?.name ?? t.account} body={user?.email} />
      {notice && (
        <Text accessibilityRole="alert" style={styles.error}>
          {notice}
        </Text>
      )}
      {session.isPending ? (
        <Loading />
      ) : user ? (
        <>
          <Card>
            <Text style={styles.label}>{billing.data?.access.active ? t.active : t.free}</Text>
            <Action
              label={t.signOut}
              outline
              disabled={busy}
              onPress={() =>
                void sign(async () => {
                  const result = await auth.signOut();
                  if (!result.error) client.clear();
                  return result;
                })
              }
            />
          </Card>
          {(reviews.data?.items.length ?? 0) > 0 && (
            <Card>
              <Text style={styles.label}>{t.reviews}</Text>
              {reviews.data?.items.map((review) => (
                <View key={review.id}>
                  <Text style={styles.accent}>
                    {review.kind} · {review.status}
                  </Text>
                  {review.feedback && <Text style={styles.body}>{review.feedback}</Text>}
                </View>
              ))}
              <Action label={t.more} outline onPress={() => router.push('/reviews')} />
            </Card>
          )}
        </>
      ) : (
        <Card>
          {providers.data?.emailPassword && (
            <>
              {signup && (
                <Field
                  accessibilityLabel={t.name}
                  placeholder={t.name}
                  value={name}
                  onChangeText={setName}
                />
              )}
              <Field
                accessibilityLabel={t.email}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={t.email}
                value={email}
                onChangeText={setEmail}
              />
              <Field
                accessibilityLabel={t.password}
                secureTextEntry
                placeholder={t.password}
                value={password}
                onChangeText={setPassword}
              />
              <Action
                label={signup ? t.register : t.signIn}
                disabled={
                  busy || !email || !password || (signup && (!name || password.length < 10))
                }
                onPress={() =>
                  void sign(() =>
                    signup
                      ? auth.signUp.email({ name: name.trim(), email: email.trim(), password })
                      : auth.signIn.email({ email: email.trim(), password }),
                  )
                }
              />
              <Action
                label={signup ? t.signIn : t.register}
                outline
                onPress={() => setSignup(!signup)}
              />
              <Action
                label={common[locale].forgotPassword}
                outline
                onPress={() => router.push('/reset-password')}
              />
            </>
          )}
          {providers.data?.apple && (
            <Action
              label={common[locale].apple}
              outline
              disabled={busy}
              onPress={() =>
                void sign(() =>
                  auth.signIn.social({ provider: 'apple', callbackURL: 'escholar://sign-in' }),
                )
              }
            />
          )}
          <Action
            label={t.google}
            outline
            disabled={busy || !providers.data?.google}
            onPress={() =>
              void sign(() =>
                auth.signIn.social({ provider: 'google', callbackURL: 'escholar://sign-in' }),
              )
            }
          />
          <Action
            label={t.facebook}
            outline
            disabled={busy || !providers.data?.facebook}
            onPress={() =>
              void sign(() =>
                auth.signIn.social({ provider: 'facebook', callbackURL: 'escholar://sign-in' }),
              )
            }
          />
          <Action
            label={t.telegram}
            outline
            disabled={busy || !providers.data?.telegram}
            onPress={() => void sign(() => signInTelegram(locale))}
          />
        </Card>
      )}
      {user && (
        <Card>
          <Action
            label={locale === 'am' ? 'የትምህርት መገለጫ' : 'Study profile'}
            outline
            onPress={() => router.push('/profile')}
          />
          <Action label={t.reviews} outline onPress={() => router.push('/reviews')} />
        </Card>
      )}
      {!user && providers.data?.emailOtp && (
        <Card>
          <Text style={styles.label}>
            {locale === 'am' ? 'በኢሜይል ኮድ ይግቡ' : 'Continue with an email code'}
          </Text>
          <Field
            accessibilityLabel={t.email}
            placeholder={t.email}
            value={email}
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={setEmail}
          />
          {sent && (
            <Field
              accessibilityLabel="Code"
              placeholder="Code"
              value={otp}
              onChangeText={setOtp}
              keyboardType="number-pad"
              maxLength={6}
            />
          )}
          <Action
            label={sent ? t.signIn : t.send}
            disabled={busy || !email || (sent && otp.length !== 6)}
            onPress={() =>
              void sign(async () => {
                const result = sent
                  ? await auth.signIn.emailOtp({ email, otp })
                  : await auth.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
                if (!result.error && !sent) setSent(true);
                return result;
              })
            }
          />
        </Card>
      )}
      <Card>
        <Text style={styles.label}>{locale === 'am' ? 'ገጽታ' : 'Theme'}</Text>
        <View style={styles.row}>
          {(['system', 'light', 'dark'] as const).map((value) => (
            <Action
              key={value}
              label={
                value === 'system'
                  ? locale === 'am'
                    ? 'የመሣሪያ'
                    : 'System'
                  : value === 'light'
                    ? locale === 'am'
                      ? 'ብርሃን'
                      : 'Light'
                    : locale === 'am'
                      ? 'ጨለማ'
                      : 'Dark'
              }
              outline={mode !== value}
              onPress={() => setMode(value)}
            />
          ))}
        </View>
      </Card>
      <Card>
        <Text style={styles.label}>{t.locale}</Text>
        <View style={styles.row}>
          <Action label={t.english} outline={locale !== 'en'} onPress={() => select('en')} />
          <Action label={t.amharic} outline={locale !== 'am'} onPress={() => select('am')} />
        </View>
        <Action label={t.help} outline onPress={() => router.push('/help')} />
      </Card>
    </Screen>
  );
}
