import { useEffect, useRef } from 'react';
import { router, usePathname, useRootNavigationState } from 'expo-router';
import { useAccount } from './remote';
export function StartupNavigation() {
  const navigation = useRootNavigationState(),
    account = useAccount(),
    path = usePathname(),
    checked = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!navigation?.key || account.sessionPending || (account.user && !account.data)) return;
    const key = account.user?.id ?? 'guest';
    if (checked.current === key) return;
    checked.current = key;
    if (path === '/' && account.data?.staff) router.replace('/admin');
  }, [navigation?.key, account.sessionPending, account.data, account.user?.id, path]);
  return null;
}
