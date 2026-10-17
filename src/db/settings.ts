import type { SQLiteDatabase } from 'expo-sqlite';

import { BASE_CURRENCY } from '@/constants/currency';
import { notifyChanged } from '@/db/subscriptions';

export type AppSettings = {
  /** Preselected on every new subscription. */
  defaultCurrency: string;
  /** Shown first in the currency picker, in this order. */
  favouriteCurrencies: string[];
};

const DEFAULTS: AppSettings = { defaultCurrency: BASE_CURRENCY, favouriteCurrencies: [] };

const KEYS: Record<keyof AppSettings, string> = {
  defaultCurrency: 'default_currency',
  favouriteCurrencies: 'favourite_currencies',
};

export async function getAppSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM app_settings',
  );
  const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const read = <K extends keyof AppSettings>(key: K): AppSettings[K] => {
    const raw = stored[KEYS[key]];
    if (raw === undefined) return DEFAULTS[key];
    try {
      return JSON.parse(raw) as AppSettings[K];
    } catch {
      return DEFAULTS[key];
    }
  };
  return {
    defaultCurrency: read('defaultCurrency'),
    favouriteCurrencies: read('favouriteCurrencies'),
  };
}

export async function setAppSetting<K extends keyof AppSettings>(
  db: SQLiteDatabase,
  key: K,
  value: AppSettings[K],
): Promise<void> {
  await db.runAsync(
    `INSERT INTO app_settings (key, value) VALUES (?, ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    KEYS[key],
    JSON.stringify(value),
  );
  notifyChanged();
}
