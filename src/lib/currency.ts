/** Converting subscription prices into the base currency. No React or database code here. */
import { BASE_CURRENCY, DEFAULT_RATES } from '@/constants/currency';
import type { Subscription } from '@/lib/subscription';

/** Units of each currency per 1 unit of the base currency (USD). */
export type Rates = Record<string, number>;

/** Defaults with the user's own rates on top. */
export function withDefaultRates(custom: Rates): Rates {
  return { ...DEFAULT_RATES, ...custom, [BASE_CURRENCY]: 1 };
}

/** Converts minor units of `currency` into minor units of the base currency. */
export function toBaseMinor(amountMinor: number, currency: string, rates: Rates): number {
  if (currency === BASE_CURRENCY) return amountMinor;
  const rate = rates[currency];
  // An unknown currency is counted as is rather than dropped from the totals.
  if (!rate || rate <= 0) return amountMinor;
  return Math.round(amountMinor / rate);
}

/** The same subscriptions with prices converted to the base currency, for totals and analytics. */
export function inBaseCurrency(subs: Subscription[], rates: Rates): Subscription[] {
  return subs.map((sub) => ({
    ...sub,
    amountMinor: toBaseMinor(sub.amountMinor, sub.currency, rates),
    currency: BASE_CURRENCY,
  }));
}

/** Parses a rate typed by the user, like `92.5` or `92,5`. Returns null unless it is positive. */
export function parseRate(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 ? value : null;
}
