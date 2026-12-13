import { useEffect } from 'react';
import { router } from 'expo-router';
import { useAccount } from '../lib/query/remote';
import { SignInScreen } from '../features/account/sign-in-screen';
export default function SignIn() {
  const account = useAccount();
  useEffect(() => {
    if (account.data) router.replace(account.data.staff ? '/admin' : '/(tabs)/account');
  }, [account.data]);
  return <SignInScreen />;
}
