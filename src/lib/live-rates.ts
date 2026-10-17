/** Downloading exchange rates from currency-api. No React or database code here. */
import { BASE_CURRENCY, CURRENCIES } from '@/constants/currency';
import type { Rates } from '@/lib/currency';

/** Where the rates come from, shown in Settings. */
export const LIVE_RATES_SOURCE = 'currency-api';

/** The same daily file from two mirrors; the second is tried if the first fails. */
export const LIVE_RATE_URLS = [
  `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${BASE_CURRENCY.toLowerCase()}.min.json`,
  `https://latest.currency-api.pages.dev/v1/currencies/${BASE_CURRENCY.toLowerCase()}.min.json`,
];

export type LiveRates = {
  /** The day the rates are for, as the source states it (YYYY-MM-DD). */
  date: string;
  /** When the app downloaded them (ISO timestamp). */
  fetchedAt: string;
  /** Units of each currency per 1 USD. */
  rates: Rates;
};

/**
 * Reads a currency-api file like `{"date":"2026-10-16","usd":{"eur":0.86,...}}`. Keeps only
 * ISO currencies the app knows, with a positive rate. Returns null if the file doesn't look right.
 */
export function parseCurrencyApi(json: unknown): Omit<LiveRates, 'fetchedAt'> | null {
  if (typeof json !== 'object' || json === null) return null;
  const { date, [BASE_CURRENCY.toLowerCase()]: table } = json as Record<string, unknown>;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (typeof table !== 'object' || table === null) return null;

  const known = new Set(CURRENCIES);
  const rates: Rates = {};
  for (const [key, value] of Object.entries(table)) {
    const code = key.toUpperCase();
    if (known.has(code) && typeof value === 'number' && Number.isFinite(value) && value > 0) {
      rates[code] = value;
    }
  }
  if (Object.keys(rates).length === 0) return null;
  return { date, rates: { ...rates, [BASE_CURRENCY]: 1 } };
}

/** True when there are no saved rates or they were downloaded on an earlier day. */
export function needsRefresh(live: LiveRates | null, now: Date): boolean {
  if (!live) return true;
  const fetched = new Date(live.fetchedAt);
  if (Number.isNaN(fetched.getTime())) return true;
  return fetched.toDateString() !== now.toDateString();
}

/** Downloads today's rates, trying each mirror in turn. Throws if none of them works. */
export async function downloadLiveRates(
  fetchFn: typeof fetch = fetch,
  now = new Date(),
): Promise<LiveRates> {
  let lastError: unknown = new Error('No rate sources');
  for (const url of LIVE_RATE_URLS) {
    try {
      const response = await fetchFn(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const parsed = parseCurrencyApi(await response.json());
      if (!parsed) throw new Error('Unexpected rates file');
      return { ...parsed, fetchedAt: now.toISOString() };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
