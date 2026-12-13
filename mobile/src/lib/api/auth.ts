import { emailOTPClient } from 'better-auth/client/plugins';
import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL?.trim() ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000')
).replace(/\/$/, '');
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL?.trim() || 'http://localhost:3000').replace(
  /\/$/,
  '',
);
export const auth = createAuthClient({
  baseURL: API_URL,
  fetchOptions: { headers: Platform.OS === 'web' ? {} : { Origin: 'escholar://' } },
  plugins: [
    emailOTPClient(),
    expoClient({ scheme: 'escholar', storagePrefix: 'escholar', storage: SecureStore }),
  ],
});
