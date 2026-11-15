import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/changes';
import type { Rates } from '@/lib/currency';
import { datedRateUrls, downloadLiveRates, downloadRates, type LiveRates } from '@/lib/live-rates';
import type { RateSnapshot } from '@/lib/rate-history';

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
  notifyChanged('rates', 'rateHistory');
  return live;
}

/** Every saved day of rates, oldest first. */
export async function listRateHistory(db: SQLiteDatabase): Promise<RateSnapshot[]> {
  const rows = await db.getAllAsync<{ date: string; rates: string }>(
    'SELECT date, rates FROM rate_history ORDER BY date ASC',
  );
  const result: RateSnapshot[] = [];
  for (const row of rows) {
    try {
      result.push({ date: row.date, rates: JSON.parse(row.rates) as Rates });
    } catch {
      // Skip a damaged row.
    }
  }
  return result;
}

/**
 * Downloads the rates of past days (YYYY-MM-DD) and keeps them in the rate history, a few at a
 * time, in order. Days already saved are left as they are. Stops at the first failure, so offline
 * it gives up quickly; returns how many days were saved (the first ones of `dates`).
 */
export async function fetchPastRates(db: SQLiteDatabase, dates: string[]): Promise<number> {
  let saved = 0;
  try {
    for (let i = 0; i < dates.length; i += 4) {
      const batch = dates.slice(i, i + 4);
      const files = await Promise.all(batch.map((date) => downloadRates(datedRateUrls(date))));
      for (const [index, file] of files.entries()) {
        // Save under the day asked for, so it isn't asked for again even if the file says otherwise.
        await db.runAsync(
          'INSERT OR IGNORE INTO rate_history (date, rates) VALUES (?, ?)',
          batch[index],
          JSON.stringify(file.rates),
        );
        saved += 1;
      }
    }
  } catch {
    // Offline or the source is down: keep what was saved and try again later.
  }
  if (saved > 0) notifyChanged('rateHistory');
  return saved;
}
