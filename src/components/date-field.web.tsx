import { StyleSheet, TextInput } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type DateFieldProps = {
  /** `YYYY-MM-DD` */
  value: string;
  onChange: (value: string) => void;
  accessibilityLabel?: string;
};

/** Web fallback: the native picker has no web version, so take `YYYY-MM-DD` as text. */
export function DateField({ value, onChange, accessibilityLabel }: DateFieldProps) {
  const theme = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="YYYY-MM-DD"
      placeholderTextColor={theme.textSecondary}
      accessibilityLabel={accessibilityLabel}
      style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    fontSize: 16,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
});
