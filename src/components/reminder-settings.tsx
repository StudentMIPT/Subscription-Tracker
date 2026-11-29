import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { DaysInput } from '@/components/days-input';
import { ThemedText } from '@/components/themed-text';
import { TimeField } from '@/components/time-field';
import { Spacing } from '@/constants/theme';
import { setAppSetting } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import {
  MAX_EXTRA_REMINDERS,
  MAX_REPEAT_HOURS,
  MIN_REPEAT_HOURS,
  REMINDER_STYLES,
  type ReminderSettings as Settings,
} from '@/lib/reminders';

/** Reminders on or off, days before a charge or trial end, and time of day, for the Settings tab. */
export function ReminderSettings({ settings }: { settings: Settings }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const extras = settings.extraChargeDays ?? [];
  const setExtra = (index: number, days: number | null) =>
    save({
      extraChargeDays:
        days === null
          ? extras.filter((_, i) => i !== index)
          : extras.map((value, i) => (i === index ? days : value)),
    });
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
            {extras.map((days, index) => (
              // Keyed by count too, so removing one starts the fields over from the saved days.
              <View key={`${index}/${extras.length}`} style={styles.extra}>
                <DaysInput
                  value={days}
                  onChange={(next) => setExtra(index, next)}
                  accessibilityLabel={strings.reminders.extraLabel(index + 2)}
                />
                <Pressable
                  onPress={() => setExtra(index, null)}
                  accessibilityRole="button"
                  accessibilityLabel={strings.reminders.removeExtra(index + 2)}
                  hitSlop={Spacing.two}>
                  <ThemedText type="small" style={{ color: theme.tint }}>
                    {strings.reminders.remove}
                  </ThemedText>
                </Pressable>
              </View>
            ))}
            {extras.length < MAX_EXTRA_REMINDERS && (
              <Pressable
                onPress={() =>
                  save({ extraChargeDays: [...extras, settings.chargeDays === 7 ? 1 : 7] })
                }
                accessibilityRole="button"
                hitSlop={Spacing.two}
                style={styles.add}>
                <ThemedText type="small" style={{ color: theme.tint }}>
                  + {strings.reminders.addExtra}
                </ThemedText>
              </Pressable>
            )}
          </Group>
          <Group label={strings.reminders.trialDays}>
            <DaysInput
              value={settings.trialDays}
              onChange={(trialDays) => save({ trialDays })}
              accessibilityLabel={strings.reminders.trialDays}
            />
          </Group>
          <Group label={strings.reminders.styleLabel}>
            <ChoiceChips
              options={REMINDER_STYLES}
              value={settings.style}
              onChange={(style) => save({ style })}
              label={(style) => strings.reminders.styles[style]}
            />
            <ThemedText type="small" themeColor="textSecondary">
              {strings.reminders.styleHint[settings.style]}
            </ThemedText>
          </Group>
          {settings.style === 'untilDone' && (
            <Group label={strings.reminders.repeatLabel}>
              <DaysInput
                value={settings.repeatHours}
                onChange={(repeatHours) => save({ repeatHours })}
                min={MIN_REPEAT_HOURS}
                max={MAX_REPEAT_HOURS}
                unit={strings.reminders.hours}
                accessibilityLabel={strings.reminders.repeatLabel}
              />
            </Group>
          )}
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
  extra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  add: {
    alignSelf: 'flex-start',
  },
});
