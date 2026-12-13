import { useReducedMotion } from '../../theme/use-reduced-motion';
import { useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, useStyles } from '../../components/ui/elements';
import { RecordList } from '../../components/ui/record-list';
import { common } from '../../i18n/common';
import { useLocale } from '../../lib/query/provider';
export function RecordPicker({
  label,
  path,
  value,
  onChange,
  multiple = false,
  valueKey = 'id',
  initialLabels = {},
}: {
  label: string;
  path: string;
  value: unknown;
  onChange: (value: unknown) => void;
  multiple?: boolean;
  valueKey?: string;
  initialLabels?: Record<string, string>;
}) {
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false),
    [names, setNames] = useState<Record<string, string>>({}),
    { locale } = useLocale(),
    t = common[locale],
    s = useStyles();
  const selected = (Array.isArray(value) ? value : [value]).filter(Boolean).map(String);
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <Action
        label={selected.map((x) => names[x] ?? initialLabels[x] ?? t.choose).join(', ') || t.choose}
        outline
        onPress={() => setOpen(true)}
      />
      {selected.length > 0 && (
        <Action label={t.remove} outline compact onPress={() => onChange(multiple ? [] : null)} />
      )}
      <Modal
        visible={open}
        animationType={reduced ? 'none' : 'slide'}
        presentationStyle="pageSheet"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={s.screen}>
          <View style={{ padding: 20 }}>
            <Action label={t.close} outline onPress={() => setOpen(false)} />
          </View>
          <RecordList<Record<string, unknown>>
            title={label}
            path={path}
            search
            idOf={(x) => String(x.id)}
            renderItem={(x) => {
              const id = String(x[valueKey] ?? x.id),
                name = String(x.name ?? x.title ?? x.ref ?? x.label ?? x.email ?? '');
              return (
                <Action
                  label={name + (x.email && x.name ? ' · ' + x.email : '')}
                  icon={selected.includes(id) ? 'checkmark-circle-outline' : undefined}
                  outline
                  onPress={() => {
                    setNames({ ...names, [id]: name });
                    onChange(
                      multiple
                        ? selected.includes(id)
                          ? selected.filter((v) => v !== id)
                          : [...selected, id]
                        : id,
                    );
                    if (!multiple) setOpen(false);
                  }}
                />
              );
            }}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}
