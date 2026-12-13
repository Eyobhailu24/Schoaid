import { Pressable, Text, View } from 'react-native';
import { helperContext } from '../help/context';
import { router, usePathname } from 'expo-router';
import { useLocale } from '../../lib/query/provider';
import { useColors } from '../../theme/provider';
import { common } from '../../i18n/common';
import { Icon } from '../../components/ui/elements';
import { auth } from '../../lib/api/auth';
export function HeaderActions() {
  const path = usePathname(),
    admin = path.startsWith('/admin'),
    { locale } = useLocale(),
    t = common[locale],
    c = useColors(),
    user = auth.useSession().data?.user;
  return (
    <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center', paddingRight: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.help}
        onPress={() => router.push({ pathname: '/ask', params: helperContext(path) })}
        style={{ padding: 12 }}
      >
        <Icon name="chatbubble-ellipses-outline" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={admin ? t.admin : user ? t.profile : t.signIn}
        onPress={() => router.push(admin ? '/admin' : user ? '/profile' : '/sign-in')}
        style={{ padding: 5 }}
      >
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: c.soft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {admin ? (
            <Icon name="grid-outline" size={18} />
          ) : user ? (
            <Text style={{ fontSize: 14, fontWeight: '600', color: c.brand }}>
              {user.name.trim().charAt(0).toLocaleUpperCase()}
            </Text>
          ) : (
            <Icon name="person-outline" size={18} />
          )}
        </View>
      </Pressable>
    </View>
  );
}
