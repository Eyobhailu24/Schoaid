import { HeaderActions } from '../../features/account/header-actions';
import { Tabs, router } from 'expo-router';
import { Pressable } from 'react-native';
import { useLocale } from '../../lib/query/provider';
import { useColors } from '../../theme/provider';
import { Icon, type IconName } from '../../components/ui/elements';
import { common } from '../../i18n/common';
export default function TabsLayout() {
  const { locale, t } = useLocale(),
    c = useColors(),
    labels = common[locale];
  const icons: Record<string, IconName> = {
    index: 'compass-outline',
    saved: 'bookmark-outline',
    applications: 'clipboard-outline',
    guides: 'book-outline',
    account: 'grid-outline',
  };
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: c.paper },
        headerTintColor: c.ink,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '600', fontSize: 18 },
        headerRight: () => <HeaderActions />,
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: 'transparent', elevation: 0 },
        tabBarLabelStyle: { fontWeight: '600', fontSize: 11 },
        tabBarIcon: ({ color, size }) => (
          <Icon
            name={icons[route.name] ?? 'ellipse-outline'}
            color={typeof color === 'string' ? color : c.muted}
            size={size}
          />
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: t.discover }} />
      <Tabs.Screen name="saved" options={{ title: t.saved }} />
      <Tabs.Screen name="applications" options={{ title: t.applications }} />
      <Tabs.Screen name="guides" options={{ title: t.guides }} />
      <Tabs.Screen name="account" options={{ title: labels.mySpace }} />
    </Tabs>
  );
}
