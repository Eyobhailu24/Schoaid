import { Alert } from 'react-native';
import { Action } from './elements';
import { common } from '../../i18n/common';
import { useLocale } from '../../lib/query/provider';
export function ConfirmAction({
  label,
  description,
  onConfirm,
  disabled,
  destructive = false,
}: {
  label: string;
  description?: string;
  onConfirm: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const { locale } = useLocale(),
    t = common[locale];
  return (
    <Action
      label={label}
      outline
      disabled={disabled}
      destructive={destructive}
      onPress={() =>
        Alert.alert(label, description ?? t.confirmHelp, [
          { text: t.cancel, style: 'cancel' },
          { text: t.confirm, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
        ])
      }
    />
  );
}
