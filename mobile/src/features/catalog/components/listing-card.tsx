import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import type { Listing } from '../../../lib/api/types';
import { useLocale } from '../../../lib/query/provider';
import { Badge, Icon, useStyles } from '../../../components/ui/elements';
import { countryName } from '../../../i18n/locations';

export function ListingCard({ item }: { item: Listing }) {
  const styles = useStyles();
  const { locale, t } = useLocale();
  const country = countryName(item.country, locale);
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/opportunity/[id]', params: { id: item.id } })}
      style={({ pressed }) => [styles.card, pressed && styles.disabled]}
    >
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.row}>
          <Icon name="globe-outline" size={16} />
          <Text style={styles.accent}>{country}</Text>
        </View>
        <Badge label={t.status[item.status]} />
      </View>
      <Text style={[styles.label, { fontSize: 19, lineHeight: 27 }]}>{item.title}</Text>
      <Text style={[styles.body, { fontSize: 13 }]}>{item.providerName}</Text>
      <Text style={styles.body} numberOfLines={2}>
        {item.summary}
      </Text>
      <Text style={styles.accent}>
        {t.funding[item.funding]} · {item.degrees.map((x) => t.degrees[x]).join(' / ')}
      </Text>
      <View style={[styles.row, { justifyContent: 'space-between', marginTop: 5 }]}>
        <View style={[styles.row, { flex: 1 }]}>
          <Icon name="calendar-outline" size={16} />
          <Text style={[styles.body, { fontSize: 13 }]}>
            {item.deadline
              ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
                  new Date(item.deadline + 'T00:00:00Z'),
                )
              : t.check}
          </Text>
        </View>
        <Icon name="arrow-forward" size={19} />
      </View>
    </Pressable>
  );
}
