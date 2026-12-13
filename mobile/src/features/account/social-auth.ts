import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { auth } from '../../lib/api/auth';
import { common } from '../../i18n/common';
import type { Locale } from '../../i18n/labels';
export const isExpoGo = Platform.OS !== 'web' && Constants.executionEnvironment === 'storeClient';
export function requireSocialBuild(locale: Locale) {
  if (isExpoGo) throw new Error(common[locale].socialBuildRequired);
}
export async function socialSignIn(provider: 'google' | 'facebook' | 'apple', locale: Locale) {
  requireSocialBuild(locale);
  return auth.signIn.social({
    provider,
    callbackURL: Platform.OS === 'web' ? '/sign-in' : 'escholar://sign-in',
    errorCallbackURL: Platform.OS === 'web' ? '/sign-in' : 'escholar://sign-in',
  });
}
