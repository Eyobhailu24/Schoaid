import { useState } from 'react';
import { Modal, Platform, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale } from '../../lib/query/provider';
import { useColors, useTheme } from '../../theme/provider';
import { useReducedMotion } from '../../theme/use-reduced-motion';
import { common } from '../../i18n/common';
import { Action, useStyles } from './elements';
export function dateOnly(value: Date) {
  return (
    value.getFullYear() +
    '-' +
    String(value.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(value.getDate()).padStart(2, '0')
  );
}
export function localDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}
export function DateField({
  label,
  value,
  onChange,
  dateTime = false,
  optional = true,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  dateTime?: boolean;
  optional?: boolean;
}) {
  const { locale } = useLocale(),
    t = common[locale],
    s = useStyles(),
    c = useColors(),
    { dark } = useTheme(),
    reduced = useReducedMotion(),
    [mode, setMode] = useState<'date' | 'time'>('date'),
    [open, setOpen] = useState(false),
    [draft, setDraft] = useState(new Date());
  const selected = value ? (dateTime ? new Date(value) : localDate(value)) : undefined;
  function show(next: 'date' | 'time') {
    setMode(next);
    setDraft(selected && Number.isFinite(selected.getTime()) ? selected : new Date());
    setOpen(true);
  }
  function commit(next: Date) {
    onChange(dateTime ? next.toISOString() : dateOnly(next));
    setOpen(false);
  }
  const picker = (
    <DateTimePicker
      value={draft}
      mode={mode}
      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      locale={locale === 'am' ? 'am_ET' : 'en_US'}
      themeVariant={dark ? 'dark' : 'light'}
      accentColor={c.brand}
      textColor={c.ink}
      onValueChange={(_, next) => (Platform.OS === 'android' ? commit(next) : setDraft(next))}
      onDismiss={() => setOpen(false)}
    />
  );
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        <Action
          label={
            selected && Number.isFinite(selected.getTime())
              ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(selected)
              : t.choose
          }
          outline
          icon="calendar-outline"
          onPress={() => show('date')}
        />
        {dateTime && (
          <Action
            label={new Intl.DateTimeFormat(locale, {
              hour: 'numeric',
              minute: '2-digit',
              timeZoneName: 'short',
            }).format(selected && Number.isFinite(selected.getTime()) ? selected : new Date())}
            outline
            icon="time-outline"
            onPress={() => show('time')}
          />
        )}
        {optional && value && (
          <Action label={t.remove} outline compact onPress={() => onChange(null)} />
        )}
      </View>
      {open &&
        (Platform.OS === 'android' ? (
          picker
        ) : (
          <Modal
            visible
            animationType={reduced ? 'none' : 'slide'}
            presentationStyle="pageSheet"
            onRequestClose={() => setOpen(false)}
          >
            <SafeAreaView style={s.screen}>
              <View style={s.stack}>
                <Text style={s.title}>{label}</Text>
                {picker}
                <Action label={t.confirm} onPress={() => commit(draft)} />
                <Action label={t.cancel} outline onPress={() => setOpen(false)} />
              </View>
            </SafeAreaView>
          </Modal>
        ))}
    </View>
  );
}
