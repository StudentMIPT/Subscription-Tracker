import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';

export type TimeOfDay = { hour: number; minute: number };

type TimeFieldProps = {
  value: TimeOfDay;
  onChange: (value: TimeOfDay) => void;
  accessibilityLabel?: string;
};

/**
 * A full-width button showing the time. Tapping it opens a time wheel below it on iOS and the
 * system time dialog on Android.
 */
export function TimeField({ value, onChange, accessibilityLabel }: TimeFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const date = new Date(2000, 0, 1, value.hour, value.minute);
  const pick = (picked: Date) => onChange({ hour: picked.getHours(), minute: picked.getMinutes() });

  const onPress = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'time',
        onValueChange: (_event, picked) => pick(picked),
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
        <ThemedText>{strings.reminders.time(value.hour, value.minute)}</ThemedText>
        <ThemedText style={{ color: theme.tint }}>
          {open ? strings.form.doneDate : strings.form.changeDate}
        </ThemedText>
      </Pressable>
      {open && Platform.OS === 'ios' && (
        <DateTimePicker
          value={date}
          mode="time"
          display="spinner"
          onValueChange={(_event, picked) => pick(picked)}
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
