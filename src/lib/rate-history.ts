/** Valuing amounts in any currency at the rates of a given day. No React or database code here. */
import type { Rates } from '@/lib/currency';

/** Saved rates of one day: units of each currency per 1 USD. */
export type RateSnapshot = { date: string; rates: Rates };

/** Converts `amountMinor` of `currency`, charged on `date` (YYYY-MM-DD), into the target currency. */
export type Converter = (amountMinor: number, currency: string, date: string) => number;

/**
 * A converter into `to`. Charges from `today` on use `current` (which includes rates you typed);
 * earlier ones use the saved rates of that day, else the closest earlier day, else the earliest
 * day there is. A currency missing from that day's rates falls back to `current`, and an amount
 * whose currency has no rate at all is counted as is rather than dropped.
 */
export function makeConverter(
  history: RateSnapshot[],
  current: Rates,
  to: string,
  today: string,
): Converter {
  const sorted = [...history].sort((a, b) => a.date.localeCompare(b.date));
  const snapshotOn = (date: string): Rates | undefined => {
    let lo = 0;
    let hi = sorted.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid].date <= date) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return (sorted[found] ?? sorted[0])?.rates;
  };
  const cache = new Map<string, Rates | undefined>();

  return (amountMinor, currency, date) => {
    if (currency === to) return amountMinor;
    let rates: Rates | undefined;
    if (date < today) {
      if (!cache.has(date)) cache.set(date, snapshotOn(date));
      rates = cache.get(date);
    }
    const from = rates?.[currency] || current[currency];
    const into = rates?.[to] || current[to];
    if (!from || !into) return amountMinor;
    return Math.round((amountMinor * into) / from);
  };
}
