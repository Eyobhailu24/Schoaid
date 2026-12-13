import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useColors } from '../../theme/provider';
const icons = {
  google: require('../../../assets/providers/google.png'),
  facebook: require('../../../assets/providers/facebook.png'),
  telegram: require('../../../assets/providers/telegram.png'),
};
export function ProviderButton({
  provider,
  label,
  busy,
  disabled,
  onPress,
}: {
  provider: keyof typeof icons;
  label: string;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        borderRadius: 14,
        paddingVertical: 14,
        paddingHorizontal: 52,
        justifyContent: 'center',
        backgroundColor: pressed ? c.soft : c.surface,
        borderWidth: 1,
        borderColor: c.line,
        opacity: disabled ? 0.45 : 1,
      })}
    >
      <View
        style={{
          position: 'absolute',
          left: 12,
          width: 32,
          height: 32,
          borderRadius: 9,
          backgroundColor: c.white,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {busy ? (
          <ActivityIndicator size="small" color={c.brand} />
        ) : (
          <Image
            source={icons[provider]}
            style={{ width: 21, height: 21 }}
            contentFit="contain"
            accessibilityElementsHidden
          />
        )}
      </View>
      <Text style={{ color: c.ink, fontSize: 14, fontWeight: '600', textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}
