import type { SQLiteDatabase } from 'expo-sqlite';

import { BASE_CURRENCY } from '@/constants/currency';
import { notifyChanged } from '@/db/subscriptions';

export type AppSettings = {
  /** Preselected on every new subscription. */
  defaultCurrency: string;
  /** Shown first in the currency picker, in this order. */
  favouriteCurrencies: string[];
  /** Settings shows exchange rates as "1 X in" this currency; null means the default currency. */
  rateCurrency: string | null;
};

const DEFAULTS: AppSettings = {
  defaultCurrency: BASE_CURRENCY,
  favouriteCurrencies: [],
  rateCurrency: null,
};

const KEYS: Record<keyof AppSettings, string> = {
  defaultCurrency: 'default_currency',
  favouriteCurrencies: 'favourite_currencies',
  rateCurrency: 'rate_currency',
};

/** The settings plus whether you picked the default currency yourself. */
export type LoadedAppSettings = AppSettings & { defaultCurrencyChosen: boolean };

export async function getAppSettings(db: SQLiteDatabase): Promise<LoadedAppSettings> {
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
    defaultCurrencyChosen: stored[KEYS.defaultCurrency] !== undefined,
    favouriteCurrencies: read('favouriteCurrencies'),
    rateCurrency: read('rateCurrency'),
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
