import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TimeOfDay = { hour: number; minute: number };

type TimeFieldProps = {
  value: TimeOfDay;
  onChange: (value: TimeOfDay) => void;
  accessibilityLabel?: string;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** Web fallback: the native picker has no web version, so take `HH:MM` as text. */
export function TimeField({ value, onChange, accessibilityLabel }: TimeFieldProps) {
  const theme = useTheme();
  const [text, setText] = useState(`${pad(value.hour)}:${pad(value.minute)}`);
  const commit = () => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
    const hour = Number(match?.[1]);
    const minute = Number(match?.[2]);
    if (match && hour < 24 && minute < 60) onChange({ hour, minute });
    else setText(`${pad(value.hour)}:${pad(value.minute)}`);
  };
  return (
    <TextInput
      value={text}
      onChangeText={setText}
      onBlur={commit}
      placeholder="HH:MM"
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
