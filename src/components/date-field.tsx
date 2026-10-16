import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { parseDateString, toDateString } from '@/lib/subscription';

type DateFieldProps = {
  /** `YYYY-MM-DD` */
  value: string;
  onChange: (value: string) => void;
  accessibilityLabel?: string;
};

/**
 * A full-width button showing the date. Tapping it opens a calendar below it on iOS
 * and the system date dialog on Android.
 */
export function DateField({ value, onChange, accessibilityLabel }: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const date = parseDateString(value) ?? new Date();

  const label = date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const onPress = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        onValueChange: (_event, picked) => onChange(toDateString(picked)),
      });
    } else {
      setOpen((current) => !current);
    }
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <ThemedText>{label}</ThemedText>
        <ThemedText style={{ color: theme.tint }}>
          {open ? strings.form.doneDate : strings.form.changeDate}
        </ThemedText>
      </Pressable>
      {open && Platform.OS === 'ios' && (
        <DateTimePicker
          value={date}
          mode="date"
          display="inline"
          accentColor={theme.tint}
          onValueChange={(_event, picked) => onChange(toDateString(picked))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  button: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});
