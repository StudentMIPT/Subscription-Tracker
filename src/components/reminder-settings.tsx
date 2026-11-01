import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { setAppSetting } from '@/db/settings';
import { strings } from '@/i18n/en';
import {
  REMINDER_DAY_OPTIONS,
  REMINDER_HOUR_OPTIONS,
  type ReminderSettings as Settings,
} from '@/lib/reminders';

/** Reminders on or off, days before a charge or trial end, and time of day, for the Settings tab. */
export function ReminderSettings({ settings }: { settings: Settings }) {
  const db = useSQLiteContext();
  const save = (patch: Partial<Settings>) =>
    setAppSetting(db, 'reminders', { ...settings, ...patch });
  const days = REMINDER_DAY_OPTIONS.map(String);

  return (
    <View style={styles.container}>
      <ChoiceChips
        options={['on', 'off']}
        value={settings.enabled ? 'on' : 'off'}
        onChange={(value) => save({ enabled: value === 'on' })}
        label={(value) => (value === 'on' ? strings.reminders.on : strings.reminders.off)}
      />
      {settings.enabled && (
        <>
          <Group label={strings.reminders.chargeDays}>
            <ChoiceChips
              options={days}
              value={String(settings.chargeDays)}
              onChange={(value) => save({ chargeDays: Number(value) })}
              label={(value) => strings.reminders.daysBefore(Number(value))}
            />
          </Group>
          <Group label={strings.reminders.trialDays}>
            <ChoiceChips
              options={days}
              value={String(settings.trialDays)}
              onChange={(value) => save({ trialDays: Number(value) })}
              label={(value) => strings.reminders.daysBefore(Number(value))}
            />
          </Group>
          <Group label={strings.reminders.time}>
            <ChoiceChips
              options={REMINDER_HOUR_OPTIONS.map(String)}
              value={String(settings.hour)}
              onChange={(value) => save({ hour: Number(value) })}
              label={(value) => strings.reminders.hour(Number(value))}
            />
          </Group>
        </>
      )}
    </View>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  group: {
    gap: Spacing.two,
  },
});
