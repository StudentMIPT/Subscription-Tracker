import { useEffect } from 'react';

import { useAppSettings, useSubscriptions } from '@/hooks/use-subscriptions';
import { syncReminders } from '@/notifications/reminders';

/** Keeps scheduled reminders in step with the database and Settings: on launch and after every change. */
export function useReminderSync() {
  const subscriptions = useSubscriptions();
  const settings = useAppSettings();
  useEffect(() => {
    if (subscriptions && settings) syncReminders(subscriptions, settings.reminders);
  }, [subscriptions, settings]);
}
