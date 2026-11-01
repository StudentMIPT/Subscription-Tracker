import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { DaysInput } from '@/components/days-input';
import { ThemedText } from '@/components/themed-text';
import { TimeField } from '@/components/time-field';
import { Spacing } from '@/constants/theme';
import { setAppSetting } from '@/db/settings';
import { strings } from '@/i18n/en';
import type { ReminderSettings as Settings } from '@/lib/reminders';

/** Reminders on or off, days before a charge or trial end, and time of day, for the Settings tab. */
export function ReminderSettings({ settings }: { settings: Settings }) {
  const db = useSQLiteContext();
  const save = (patch: Partial<Settings>) =>
    setAppSetting(db, 'reminders', { ...settings, ...patch });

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
            <DaysInput
              value={settings.chargeDays}
              onChange={(chargeDays) => save({ chargeDays })}
              accessibilityLabel={strings.reminders.chargeDays}
            />
          </Group>
          <Group label={strings.reminders.trialDays}>
            <DaysInput
              value={settings.trialDays}
              onChange={(trialDays) => save({ trialDays })}
              accessibilityLabel={strings.reminders.trialDays}
            />
          </Group>
          <Group label={strings.reminders.timeLabel}>
            <TimeField
              value={{ hour: settings.hour, minute: settings.minute }}
              onChange={({ hour, minute }) => save({ hour, minute })}
              accessibilityLabel={strings.reminders.timeLabel}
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
