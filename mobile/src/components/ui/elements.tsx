import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useColors } from '../../theme/provider';
const createStyles = (c: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.paper },
    stack: { gap: 16, padding: 20 },
    card: {
      borderWidth: 1,
      borderColor: 'transparent',
      borderRadius: 22,
      padding: 20,
      gap: 12,
      backgroundColor: c.surface,
      shadowColor: c.ink,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.04,
      shadowRadius: 12,
      elevation: 1,
    },
    hero: { backgroundColor: c.soft, borderRadius: 26, padding: 26, gap: 10 },
    heroTitle: { fontSize: 30, fontWeight: '800', color: c.ink },
    heroBody: { color: c.muted, fontSize: 15, lineHeight: 24 },
    title: { fontSize: 24, fontWeight: '800', color: c.ink },
    label: { fontSize: 15, fontWeight: '600', color: c.ink },
    body: { fontSize: 15, lineHeight: 24, color: c.muted },
    accent: { fontSize: 14, fontWeight: '600', color: c.brand },
    row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' },
    error: { color: c.danger, fontSize: 14, lineHeight: 22 },
    field: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      minHeight: 48,
      backgroundColor: c.soft,
      color: c.ink,
      borderColor: 'transparent',
      borderWidth: 1,
      borderRadius: 14,
      fontSize: 15,
    },
    button: {
      minHeight: 46,
      flexDirection: 'row',
      gap: 8,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: c.brand,
    },
    outline: { backgroundColor: c.soft },
    buttonText: { color: c.onBrand, fontWeight: '600', fontSize: 14 },
    disabled: { opacity: 0.45 },
  });
export function useStyles() {
  const colors = useColors();
  return useMemo(() => createStyles(colors), [colors]);
}
export function Screen({
  children,
  scrollKey,
}: {
  children: ReactNode;
  scrollKey?: string | number;
}) {
  const s = useStyles(),
    insets = useSafeAreaInsets(),
    scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (scrollKey !== undefined) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [scrollKey]);
  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={92}
    >
      <ScrollView
        ref={scroll}
        style={s.screen}
        contentContainerStyle={[s.stack, { paddingBottom: Math.max(insets.bottom, 20) }]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const s = useStyles();
  return <View style={[s.card, style]}>{children}</View>;
}
export type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  return <Ionicons name={name} size={size} color={color ?? c.brand} />;
}
export function Action({
  label,
  onPress,
  outline,
  disabled,
  icon,
  destructive,
  compact,
}: {
  label: string;
  onPress: () => void;
  outline?: boolean;
  disabled?: boolean;
  icon?: IconName;
  destructive?: boolean;
  compact?: boolean;
}) {
  const s = useStyles(),
    c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        outline && s.outline,
        compact && { alignSelf: 'flex-start' },
        (pressed || disabled) && s.disabled,
      ]}
    >
      {icon && (
        <Icon
          name={icon}
          size={18}
          color={destructive ? c.danger : outline ? c.brand : c.onBrand}
        />
      )}
      <Text style={[s.buttonText, outline && s.accent, destructive && { color: c.danger }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  error,
  style,
  ...props
}: TextInputProps & { label?: string; error?: string }) {
  const c = useColors(),
    s = useStyles(),
    [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 7 }}>
      {label && <Text style={s.label}>{label}</Text>}
      <TextInput
        placeholderTextColor={c.muted}
        accessibilityLabel={label ?? props.accessibilityLabel}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          s.field,
          props.multiline && { minHeight: 112, textAlignVertical: 'top' },
          focused && { borderColor: c.brand },
          style,
        ]}
      />
      {error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
    </View>
  );
}
export function Loading() {
  const c = useColors();
  return <ActivityIndicator accessibilityRole="progressbar" color={c.brand} />;
}
export function Hero({ title, body, icon }: { title: string; body?: string; icon?: IconName }) {
  const s = useStyles(),
    c = useColors();
  return (
    <View style={[s.hero, { overflow: 'hidden' }]}>
      {icon && (
        <>
          <View
            accessible={false}
            style={{
              position: 'absolute',
              width: 170,
              height: 170,
              borderRadius: 85,
              backgroundColor: c.brand,
              opacity: 0.08,
              right: -65,
              top: -60,
            }}
          />
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 16,
              backgroundColor: c.surface,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 4,
            }}
          >
            <Icon name={icon} size={24} />
          </View>
        </>
      )}
      <Text accessibilityRole="header" style={s.heroTitle}>
        {title}
      </Text>
      {body && <Text style={s.heroBody}>{body}</Text>}
    </View>
  );
}
export function Notice({ error, success }: { error?: unknown; success?: string }) {
  const s = useStyles();
  return error ? (
    <Text accessibilityRole="alert" style={s.error}>
      {error instanceof Error ? error.message : String(error)}
    </Text>
  ) : success ? (
    <Text accessibilityLiveRegion="polite" style={s.accent}>
      {success}
    </Text>
  ) : null;
}
export function Badge({ label }: { label: string }) {
  const s = useStyles(),
    c = useColors();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: c.soft,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
      }}
    >
      <Text style={s.accent}>{label}</Text>
    </View>
  );
}
