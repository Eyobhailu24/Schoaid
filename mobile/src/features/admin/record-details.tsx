import { Text, View } from 'react-native';
import { Action, Badge, Card, useStyles } from '../../components/ui/elements';
import { useLocale } from '../../lib/query/provider';
import { openHelpfulLink } from '../../lib/api/navigation';
import { adminLabel } from './labels';
import type { Data } from './schema';
const internal = /^(id|.*Id|.*Ids|slug|code|version|pending|translations|roleCodes|.*_id|.*_ids)$/;
export function RecordDetails({ data, depth = 0 }: { data: unknown; depth?: number }) {
  const { locale } = useLocale(),
    s = useStyles();
  if (data === null || data === undefined) return null;
  if (Array.isArray(data))
    return (
      <>
        {data.map((value, i) => (
          <Card key={i}>
            <RecordDetails data={value} depth={depth + 1} />
          </Card>
        ))}
      </>
    );
  if (typeof data !== 'object')
    return (
      <Text selectable style={s.body}>
        {adminLabel(locale, String(data))}
      </Text>
    );
  return (
    <>
      {Object.entries(data as Data)
        .filter(([key, value]) => !internal.test(key) && value !== null && value !== undefined)
        .map(([key, value]) => {
          const label = adminLabel(locale, key);
          if (key === 'amount' && typeof (data as Data).currency === 'string') {
            const currency = String((data as Data).currency),
              digits =
                new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
                  .maximumFractionDigits ?? 2;
            return (
              <View key={key}>
                <Text style={s.label}>{label}</Text>
                <Text style={s.body}>
                  {new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
                    Number(value) / 10 ** digits,
                  )}
                </Text>
              </View>
            );
          }
          return (
            <View key={key} style={{ gap: 6 }}>
              <Text style={s.label}>{label}</Text>
              {typeof value === 'boolean' ? (
                <Badge label={adminLabel(locale, value ? 'active' : 'none')} />
              ) : typeof value === 'object' ? (
                depth < 4 ? (
                  <RecordDetails data={value} depth={depth + 1} />
                ) : null
              ) : typeof value === 'string' && /^https:\/\//.test(value) ? (
                <Action
                  label={label}
                  outline
                  icon="open-outline"
                  onPress={() => void openHelpfulLink(value)}
                />
              ) : (
                <Text selectable style={s.body}>
                  {typeof value === 'number'
                    ? new Intl.NumberFormat(locale).format(value)
                    : adminLabel(locale, String(value))}
                </Text>
              )}
            </View>
          );
        })}
    </>
  );
}
