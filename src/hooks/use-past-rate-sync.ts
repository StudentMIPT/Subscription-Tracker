import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';

import { fetchPastRates } from '@/db/live-rates';

/** At most this many days are downloaded per visit, so a long history fills in over a few. */
const MAX_DAYS_PER_RUN = 40;

/**
 * Downloads the rates of the past days in `missing` that aren't saved yet. Runs again when the
 * list changes; a failure (usually offline) waits for the next change or the next visit. Returns
 * true while downloading.
 */
export function usePastRateSync(missing: string[]): boolean {
  const db = useSQLiteContext();
  const failed = useRef(new Set<string>());
  const [loading, setLoading] = useState(false);
  const key = missing.join(',');

  useEffect(() => {
    const todo = key
      .split(',')
      .filter((date) => date && !failed.current.has(date))
      .slice(0, MAX_DAYS_PER_RUN);
    if (todo.length === 0) return;
    let active = true;
    setLoading(true);
    fetchPastRates(db, todo)
      .then((saved) => {
        // Days that could not be downloaded aren't retried until the screen opens again.
        if (saved < todo.length) for (const date of todo.slice(saved)) failed.current.add(date);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [db, key]);

  return loading;
}
