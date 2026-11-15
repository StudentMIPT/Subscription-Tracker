import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toDateString } from '@/lib/subscription';

/** How often an open screen checks whether the day has changed. */
const CHECK_EVERY_MS = 60_000;

/**
 * The current date, replaced only when the calendar day changes: when the app comes back to the
 * foreground on a later day, or stays open past midnight. Screens use it instead of `new Date()`
 * so "due tomorrow" and this month's totals don't stay on the day the screen was first shown, and
 * so their numbers aren't worked out again on every render.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    const check = () =>
      setToday((shown) => {
        const now = new Date();
        return toDateString(now) === toDateString(shown) ? shown : now;
      });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);

  return today;
}
