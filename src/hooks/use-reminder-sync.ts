import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useAppSettings, usePaymentMethods, useSubscriptions } from '@/hooks/use-subscriptions';
import { useToday } from '@/hooks/use-today';
import type { ReminderSettings } from '@/lib/reminders';
import { syncReminders, tidyShownReminders } from '@/notifications/reminders';

/**
 * Keeps scheduled reminders in step with the database and Settings: on launch, after a change to
 * a subscription or a payment method (cards remind before they expire), to the reminder settings or to what is marked Done, and once on every new day
 * the app is opened (only a few charges ahead are scheduled per subscription, so they need
 * topping up). Each time the app comes to the front it also clears older repeats of a reminder.
 */
export function useReminderSync() {
  const subscriptions = useSubscriptions();
  const methods = usePaymentMethods();
  const settings = useAppSettings();
  const today = useToday();
  // As text, so saving some other setting (such as a chart choice) doesn't reschedule everything.
  const reminders = settings ? JSON.stringify(settings.reminders) : null;
  const done = settings ? JSON.stringify(settings.remindersDone) : null;
  useEffect(() => {
    if (subscriptions && reminders && done) {
      syncReminders(
        subscriptions,
        methods,
        JSON.parse(reminders) as ReminderSettings,
        JSON.parse(done) as string[],
      );
    }
  }, [subscriptions, methods, reminders, done, today]);

  useEffect(() => {
    if (!done) return;
    const keys = new Set(JSON.parse(done) as string[]);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active')
        tidyShownReminders(keys).catch((error) => console.warn('Could not tidy reminders', error));
    });
    return () => subscription.remove();
  }, [done]);
}
