import { useEffect } from 'react';

import { useSubscriptions } from '@/hooks/use-subscriptions';
import { syncReminders } from '@/notifications/reminders';

/** Keeps scheduled reminders in step with the database: on launch and after every change. */
export function useReminderSync() {
  const subscriptions = useSubscriptions();
  useEffect(() => {
    if (subscriptions) syncReminders(subscriptions);
  }, [subscriptions]);
}
