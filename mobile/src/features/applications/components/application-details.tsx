import { workspaceMessages } from '../../../i18n/workspace';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Action, Field, useStyles } from '../../../components/ui/elements';
import { api } from '../../../lib/api/client';
import { useLocale } from '../../../lib/query/provider';

export function ApplicationDetails({
  id,
  notes,
  status,
  onSaved,
}: {
  id: string;
  notes: string;
  status: string;
  onSaved: () => void;
}) {
  const styles = useStyles();
  const { locale, t } = useLocale();
  const am = locale === 'am';
  const [text, setText] = useState(notes),
    [state, setState] = useState(status),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const options = [
    ['planning', workspaceMessages[locale].planning],
    ['in_progress', workspaceMessages[locale].inProgress],
    ['submitted', workspaceMessages[locale].submitted],
    ['accepted', workspaceMessages[locale].accepted],
    ['declined', workspaceMessages[locale].declined],
    ['withdrawn', workspaceMessages[locale].withdrawn],
  ];
  return (
    <View style={{ gap: 10 }}>
      <Text style={styles.label}>{workspaceMessages[locale].status}</Text>
      <View style={styles.row}>
        {options.map(([value, label]) => (
          <Action
            key={value}
            label={label}
            outline={state !== value}
            onPress={() => setState(value)}
          />
        ))}
      </View>
      <Field
        accessibilityLabel={workspaceMessages[locale].notes}
        placeholder={workspaceMessages[locale].applicationNotes}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={5000}
      />
      <Action
        label={workspaceMessages[locale].save}
        disabled={busy}
        outline
        onPress={async () => {
          setBusy(true);
          setMessage('');
          try {
            await api('/applications/' + id, {
              method: 'PATCH',
              body: JSON.stringify({ notes: text, status: state }),
            });
            onSaved();
            setMessage(workspaceMessages[locale].saved);
          } catch (e) {
            setMessage(e instanceof Error ? e.message : t.error);
          } finally {
            setBusy(false);
          }
        }}
      />
      {!!message && (
        <Text accessibilityRole="alert" style={styles.body}>
          {message}
        </Text>
      )}
    </View>
  );
}
