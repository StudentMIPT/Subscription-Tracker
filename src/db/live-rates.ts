import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/subscriptions';
import type { Rates } from '@/lib/currency';
import { downloadLiveRates, type LiveRates } from '@/lib/live-rates';

const KEY = 'live_rates';

/** The last downloaded rates, or null if none were downloaded yet. */
export async function getLiveRates(db: SQLiteDatabase): Promise<LiveRates | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    KEY,
  );
  if (!row) return null;
  try {
    return JSON.parse(row.value) as LiveRates;
  } catch {
    return null;
  }
}

/**
 * The saved rates for a day (YYYY-MM-DD): that day's snapshot, else the closest earlier one,
 * else the earliest one there is. Null when no rates were ever saved.
 */
export async function getRatesOn(db: SQLiteDatabase, date: string): Promise<Rates | null> {
  const row =
    (await db.getFirstAsync<{ rates: string }>(
      'SELECT rates FROM rate_history WHERE date <= ? ORDER BY date DESC LIMIT 1',
      date,
    )) ??
    (await db.getFirstAsync<{ rates: string }>(
      'SELECT rates FROM rate_history ORDER BY date ASC LIMIT 1',
    ));
  if (!row) return null;
  try {
    return JSON.parse(row.rates) as Rates;
  } catch {
    return null;
  }
}

/**
 * Downloads today's rates, saves them as the current rates and keeps them as that day's
 * snapshot in the rate history. Throws if offline or the source is down.
 */
export async function refreshLiveRates(db: SQLiteDatabase): Promise<LiveRates> {
  const live = await downloadLiveRates();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      KEY,
      JSON.stringify(live),
    );
    await db.runAsync(
      `INSERT INTO rate_history (date, rates) VALUES (?, ?)
       ON CONFLICT (date) DO UPDATE SET rates = excluded.rates`,
      live.date,
      JSON.stringify(live.rates),
    );
  });
  notifyChanged();
  return live;
}
