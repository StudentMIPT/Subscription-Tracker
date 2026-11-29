import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, StyleSheet, View } from 'react-native';

import { SubscriptionIcon } from '@/components/subscription-icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { markReminderDone } from '@/db/settings';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import type { OpenReminder } from '@/lib/reminders';
import { daysBetween, formatMoney, type Subscription } from '@/lib/subscription';
import { formatDate } from '@/lib/locale';

type OpenRemindersProps = {
  reminders: OpenReminder[];
  subscriptions: Subscription[];
  today: Date;
  onOpen: (subscriptionId: number) => void;
};

function when(chargeDate: Date, today: Date): string {
  const days = daysBetween(today, chargeDate);
  if (days === 0) return strings.row.today.toLowerCase();
  if (days === 1) return strings.row.tomorrow.toLowerCase();
  if (days <= 30) return strings.row.inDays(days).toLowerCase();
  return formatDate(chargeDate, { month: 'short', day: true });
}

/**
 * Reminders that wait for Done, above the list: the same charges whose notifications keep coming,
 * so they can be marked Done here too.
 */
export function OpenReminders({ reminders, subscriptions, today, onOpen }: OpenRemindersProps) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const byId = new Map(subscriptions.map((s) => [s.id, s]));
  const rows = reminders.flatMap((reminder) => {
    const sub = byId.get(reminder.subscriptionId);
    return sub ? [{ reminder, sub }] : [];
  });
  if (rows.length === 0) return null;

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" themeColor="textSecondary" style={styles.title}>
        {strings.reminders.openTitle}
      </ThemedText>
      {rows.map(({ reminder, sub }) => {
        const amount = formatMoney(sub.amountMinor, sub.currency);
        const price = sub.variableAmount ? strings.payments.approx(amount) : amount;
        const due = when(reminder.chargeDate, today);
        return (
          <View
            key={reminder.key}
            style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
            <Pressable
              onPress={() => onOpen(sub.id)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
              <SubscriptionIcon name={sub.name} icon={sub.icon} />
              <View style={styles.text}>
                <ThemedText numberOfLines={1}>{sub.name}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {reminder.kind === 'trial'
                    ? strings.reminders.open.trial(due)
                    : strings.reminders.open.charge(price, due)}
                </ThemedText>
                {sub.reminderNote.trim() !== '' && (
                  <ThemedText type="small" numberOfLines={2}>
                    {sub.reminderNote.trim()}
                  </ThemedText>
                )}
              </View>
            </Pressable>
            <Pressable
              onPress={() => markReminderDone(db, reminder.key)}
              accessibilityRole="button"
              accessibilityLabel={`${strings.reminders.done}: ${sub.name}`}
              hitSlop={Spacing.two}
              style={({ pressed }) => [
                styles.done,
                { backgroundColor: theme.tint },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="smallBold" style={{ color: theme.onTint }}>
                {strings.reminders.done}
              </ThemedText>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  title: {
    paddingHorizontal: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
  done: {
    paddingVertical: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.7,
  },
});
