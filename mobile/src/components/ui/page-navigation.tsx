import { Pressable, Text, View } from 'react-native';
import { useLocale } from '../../lib/query/provider';
import type { Page } from '../../lib/api/pagination';
import { paginationMessages } from '../../i18n/pagination';
import { Icon, useStyles } from './elements';
import { useColors } from '../../theme/provider';
export function pageNumbers(page: number, total: number): (number | string)[] {
  const values = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((x) => values.add(x));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((x) => values.add(x));
  const sorted = [...values].filter((x) => x > 0 && x <= total).sort((a, b) => a - b);
  const result: (number | string)[] = [];
  for (const value of sorted) {
    const previous = result[result.length - 1];
    if (typeof previous === 'number' && value - previous > 1) result.push('gap-' + value);
    result.push(value);
  }
  return result;
}

export function PageNavigation({
  data,
  pending,
  onPage,
}: {
  data?: Page<unknown>;
  pending: boolean;
  onPage: (page: number) => void;
}) {
  const { locale } = useLocale(),
    styles = useStyles(),
    colors = useColors(),
    t = paginationMessages[locale];
  if (!data || (data.total <= data.pageSize && data.page === 1)) return null;
  const format = new Intl.NumberFormat(locale);
  return (
    <View style={styles.stack}>
      <View style={[styles.row, { justifyContent: 'center', gap: 4 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.previous}
          disabled={pending || data.page <= 1}
          onPress={() => onPage(data.page - 1)}
          style={{ padding: 12, opacity: pending || data.page <= 1 ? 0.4 : 1 }}
        >
          <Icon name="chevron-back" size={16} />
        </Pressable>
        {pageNumbers(data.page, Math.ceil(data.total / data.pageSize)).map((entry) =>
          typeof entry === 'string' ? (
            <Text key={entry} style={styles.body}>
              …
            </Text>
          ) : (
            <Pressable
              key={entry}
              accessibilityRole="button"
              accessibilityLabel={format.format(entry)}
              accessibilityState={{ selected: entry === data.page, disabled: pending }}
              disabled={pending}
              onPress={() => onPage(entry)}
              style={({ pressed }) => ({
                minWidth: 36,
                minHeight: 44,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor:
                  entry === data.page ? colors.brand : pressed ? colors.soft : colors.paper,
              })}
            >
              <Text
                style={[
                  styles.body,
                  { fontSize: 14, color: entry === data.page ? colors.onBrand : colors.ink },
                ]}
              >
                {format.format(entry)}
              </Text>
            </Pressable>
          ),
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.next}
          disabled={pending || !data.hasNext}
          onPress={() => onPage(data.page + 1)}
          style={{ padding: 12, opacity: pending || !data.hasNext ? 0.4 : 1 }}
        >
          <Icon name="chevron-forward" size={16} />
        </Pressable>
      </View>
    </View>
  );
}
