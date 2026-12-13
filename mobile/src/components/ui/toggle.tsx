import { Switch, Text, View } from 'react-native';
import { useColors } from '../../theme/provider';
import { useStyles } from './elements';
export function Toggle({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const c = useColors(),
    s = useStyles();
  return (
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <Text style={[s.label, { flex: 1 }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: c.line, true: c.brand }}
        thumbColor={c.surface}
      />
    </View>
  );
}
