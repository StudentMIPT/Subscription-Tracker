import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { getLiveRates, refreshLiveRates } from '@/db/live-rates';
import { needsRefresh } from '@/lib/live-rates';

/**
 * Downloads exchange rates once a day: on launch and whenever the app comes back to the
 * foreground. Offline, it quietly keeps the last saved rates.
 */
export function useLiveRateSync() {
  const db = useSQLiteContext();
  const running = useRef(false);

  useEffect(() => {
    async function sync() {
      if (running.current) return;
      running.current = true;
      try {
        if (needsRefresh(await getLiveRates(db), new Date())) await refreshLiveRates(db);
      } catch {
        // Try again next time the app opens.
      } finally {
        running.current = false;
      }
    }
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [db]);
}
