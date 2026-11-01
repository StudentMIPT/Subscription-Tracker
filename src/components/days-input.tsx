import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { MAX_REMINDER_DAYS } from '@/lib/reminders';

/** A whole number of days before a date, 0 to `MAX_REMINDER_DAYS`; other text is undone on blur. */
export function DaysInput({
  value,
  onChange,
  accessibilityLabel,
}: {
  value: number;
  onChange: (days: number) => void;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const [text, setText] = useState(String(value));

  function update(next: string) {
    setText(next);
    const days = Number(next);
    if (/^\d{1,3}$/.test(next.trim()) && days <= MAX_REMINDER_DAYS) onChange(days);
  }

  return (
    <View style={styles.row}>
      <TextInput
        value={text}
        onChangeText={update}
        onBlur={() => setText(String(value))}
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={3}
        accessibilityLabel={accessibilityLabel}
        style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
      />
      <ThemedText themeColor="textSecondary">{strings.reminders.daysBefore(value)}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  input: {
    width: 72,
    fontSize: 16,
    textAlign: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
  },
});
