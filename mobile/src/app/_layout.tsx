import { StartupNavigation } from '../lib/query/startup-navigation';
import { useReducedMotion } from '../theme/use-reduced-motion';
import { Stack } from 'expo-router';
import { HeaderActions } from '../features/account/header-actions';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MobileProvider, useLocale } from '../lib/query/provider';
import { ThemeProvider, useColors, useTheme } from '../theme/provider';
import { common } from '../i18n/common';
const client = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30000, gcTime: 300000, retry: 1 },
    mutations: { retry: false },
  },
});
function Screens() {
  const { locale, t } = useLocale(),
    m = common[locale],
    c = useColors(),
    { dark } = useTheme(),
    reduced = useReducedMotion();
  return (
    <>
      <StartupNavigation />
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          animation: reduced ? 'none' : 'default',
          title: 'Schoaid',
          headerTintColor: c.ink,
          headerStyle: { backgroundColor: c.paper },
          headerTitleStyle: { fontSize: 18, fontWeight: '600' },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: c.paper },
          headerRight: () => <HeaderActions />,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="opportunity/[id]" options={{ title: t.discover }} />
        <Stack.Screen name="guide/[slug]" options={{ title: t.guides }} />
        <Stack.Screen name="help" options={{ title: m.help }} />
        <Stack.Screen name="ask" options={{ title: m.help }} />
        <Stack.Screen name="profile" options={{ title: m.profile }} />
        <Stack.Screen name="billing" options={{ title: m.billing }} />
        <Stack.Screen name="admin" options={{ title: m.admin }} />
        <Stack.Screen name="sign-in" options={{ title: m.signIn }} />
        <Stack.Screen name="reset-password" options={{ title: m.resetPassword }} />
      </Stack>
    </>
  );
}
export default function Layout() {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <MobileProvider>
          <Screens />
        </MobileProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
