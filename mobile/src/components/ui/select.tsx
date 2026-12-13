import { useReducedMotion } from '../../theme/use-reduced-motion';
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Field, Icon, useStyles } from './elements';
import { useColors } from '../../theme/provider';
import { useLocale } from '../../lib/query/provider';
import { common } from '../../i18n/common';
export type Option = { value: string; label: string; disabled?: boolean };
export function Select({
  label,
  value,
  options,
  onChange,
  multiple = false,
  disabled = false,
}: {
  label: string;
  value: string | string[];
  options: Option[];
  onChange: (value: string | string[]) => void;
  multiple?: boolean;
  disabled?: boolean;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false),
    [q, setQ] = useState('');
  const s = useStyles(),
    c = useColors(),
    { locale } = useLocale(),
    t = common[locale];
  const values = Array.isArray(value) ? value : [value],
    selected = options.filter((x) => values.includes(x.value));
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={() => {
          setQ('');
          setOpen(true);
        }}
        style={[s.field, s.row, { justifyContent: 'space-between' }]}
      >
        <Text
          numberOfLines={2}
          style={[s.body, { flex: 1, color: selected.length ? c.ink : c.muted }]}
        >
          {selected.map((x) => x.label).join(', ') || t.choose}
        </Text>
        <Icon name="chevron-down" size={16} />
      </Pressable>
      <Modal
        visible={open}
        animationType={reduced ? 'none' : 'slide'}
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={s.screen}>
          <View style={s.stack}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={s.title}>{label}</Text>
              <Action label={t.close} outline onPress={() => setOpen(false)} />
            </View>
            <Field
              accessibilityLabel={t.search}
              placeholder={t.search}
              value={q}
              onChangeText={setQ}
            />
          </View>
          <FlatList
            data={options.filter((x) =>
              x.label.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()),
            )}
            keyExtractor={(x) => x.value}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={14}
            maxToRenderPerBatch={16}
            windowSize={5}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole={multiple ? 'checkbox' : 'radio'}
                accessibilityState={{
                  checked: values.includes(item.value),
                  disabled: item.disabled,
                }}
                disabled={item.disabled}
                onPress={() => {
                  onChange(
                    multiple
                      ? values.includes(item.value)
                        ? values.filter((v) => v !== item.value)
                        : [...values, item.value]
                      : item.value,
                  );
                  if (!multiple) setOpen(false);
                }}
                style={({ pressed }) => ({
                  minHeight: 52,
                  padding: 14,
                  borderRadius: 12,
                  flexDirection: 'row',
                  gap: 12,
                  alignItems: 'center',
                  backgroundColor: pressed || values.includes(item.value) ? c.soft : c.paper,
                  opacity: item.disabled ? 0.45 : 1,
                })}
              >
                <Text style={[s.body, { flex: 1, color: c.ink }]}>{item.label}</Text>
                {values.includes(item.value) && <Icon name="checkmark" />}
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
