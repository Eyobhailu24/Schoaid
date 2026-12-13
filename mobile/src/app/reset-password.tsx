import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Action, Card, Field, Hero, Notice, Screen, useStyles } from '../components/ui/elements';
import { useLocale } from '../lib/query/provider';
import { common } from '../i18n/common';
import { accountMessages } from '../i18n/account';
import { accountApi, authAction } from '../features/account/api';
import { auth } from '../lib/api/auth';
export default function Reset() {
  const { token } = useLocalSearchParams<{ token?: string }>(),
    { locale } = useLocale(),
    t = common[locale],
    m = accountMessages[locale],
    s = useStyles(),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState('');
  const send = useMutation({
    mutationFn: () =>
      token
        ? authAction(auth.resetPassword({ newPassword: password, token }))
        : accountApi.reset(email.trim()),
    onSuccess: () => {
      setPassword('');
      setConfirm('');
    },
  });
  return (
    <Screen>
      <Hero title={t.resetPassword} />
      <Card>
        {token ? (
          <>
            <Text style={s.body}>{m.passwordHelp}</Text>
            <Field
              label={t.newPassword}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              maxLength={128}
            />
            <Field
              label={m.confirmPassword}
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              autoCapitalize="none"
              maxLength={128}
            />
          </>
        ) : (
          <Field
            label={t.email}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        )}
        <Action
          label={token ? t.resetPassword : t.sendReset}
          disabled={
            send.isPending ||
            (token ? password.length < 10 || password !== confirm : !email.includes('@'))
          }
          onPress={() => send.mutate()}
        />
        <Notice
          error={send.error}
          success={send.isSuccess ? (token ? t.saved : t.checkEmail) : undefined}
        />
        {send.isSuccess && token && (
          <Action label={t.signIn} outline onPress={() => router.replace('/sign-in')} />
        )}
      </Card>
    </Screen>
  );
}
