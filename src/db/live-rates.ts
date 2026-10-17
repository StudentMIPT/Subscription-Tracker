import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/subscriptions';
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

/** Downloads today's rates and saves them. Throws if offline or the source is down. */
export async function refreshLiveRates(db: SQLiteDatabase): Promise<LiveRates> {
  const live = await downloadLiveRates();
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    KEY,
    JSON.stringify(live),
  );
  notifyChanged();
  return live;
}
