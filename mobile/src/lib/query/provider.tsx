import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { addNetworkStateListener } from 'expo-network';
import { useQueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { auth } from '../api/auth';
import { text, type Locale } from '../../i18n/labels';
const LocaleContext = createContext<{ locale: Locale; select: (locale: Locale) => void }>({
  locale: 'en',
  select: () => {},
});
export function useLocale() {
  const value = useContext(LocaleContext);
  return { ...value, t: text[value.locale] };
}

export function MobileProvider({ children }: { children: ReactNode }) {
  const [locale, saveLocale] = useState<Locale>('en');
  const client = useQueryClient();
  const session = auth.useSession();
  const user = session.data?.user.id;
  const previous = useRef<string | undefined>(undefined);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    onlineManager.setEventListener((setOnline) => {
      const network = addNetworkStateListener((state) =>
        setOnline(state.isInternetReachable ?? state.isConnected ?? true),
      );
      return () => network.remove();
    });
    void SecureStore.getItemAsync('escholar-locale')
      .then((value) => {
        if (value === 'am') saveLocale('am');
      })
      .catch(() => {});
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (session.isPending) return;
    if (previous.current !== user) {
      const filter = {
        predicate: (query: { queryKey: readonly unknown[] }) =>
          query.queryKey[0] === 'account' && (!user || query.queryKey[1] !== user),
      };
      void client.cancelQueries(filter);
      client.removeQueries(filter);
      previous.current = user;
    }
  }, [user, session.isPending, client]);
  const select = (locale: Locale) => {
    saveLocale(locale);
    void SecureStore.setItemAsync('escholar-locale', locale).catch(() => {});
  };
  return <LocaleContext.Provider value={{ locale, select }}>{children}</LocaleContext.Provider>;
}
