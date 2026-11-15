import { useEffect } from 'react';

import { useAppSettings, useSubscriptions } from '@/hooks/use-subscriptions';
import { useToday } from '@/hooks/use-today';
import type { ReminderSettings } from '@/lib/reminders';
import { syncReminders } from '@/notifications/reminders';

/**
 * Keeps scheduled reminders in step with the database and Settings: on launch, after a change to
 * a subscription or to the reminder settings, and once on every new day the app is opened (only a
 * few charges ahead are scheduled per subscription, so they need topping up).
 */
export function useReminderSync() {
  const subscriptions = useSubscriptions();
  const settings = useAppSettings();
  const today = useToday();
  // As text, so saving some other setting (such as a chart choice) doesn't reschedule everything.
  const reminders = settings ? JSON.stringify(settings.reminders) : null;
  useEffect(() => {
    if (subscriptions && reminders) {
      syncReminders(subscriptions, JSON.parse(reminders) as ReminderSettings);
    }
  }, [subscriptions, reminders, today]);
}
