import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { applyDueScheduledPlans } from '@/db/subscriptions';
import { useToday } from '@/hooks/use-today';

/**
 * Makes plan changes scheduled ahead real once their day comes: on launch and on every new day
 * the app is open or comes back to the front. Until then the ledger and reminders already count
 * them from their date.
 */
export function useScheduledPlans() {
  const db = useSQLiteContext();
  const today = useToday();
  useEffect(() => {
    applyDueScheduledPlans(db, today).catch((error) =>
      console.warn('Could not apply scheduled plan changes', error),
    );
  }, [db, today]);
}
