import { useLocalSearchParams } from 'expo-router';
import { SettingsScreen } from '../../features/account/settings-screen';
export default function AccountSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  return <SettingsScreen key={section} section={section} />;
}
