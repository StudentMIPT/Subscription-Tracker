import type { SQLiteDatabase } from 'expo-sqlite';

import { BASE_CURRENCY } from '@/constants/currency';
import { notifyChanged } from '@/db/subscriptions';
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '@/lib/reminders';

export type AppSettings = {
  /** Preselected on every new subscription. */
  defaultCurrency: string;
  /** Shown first in the currency picker, in this order. */
  favouriteCurrencies: string[];
  /** Settings shows exchange rates as "1 X in" this currency; null means the default currency. */
  rateCurrency: string | null;
  /** Totals and analytics are shown in this currency; null means the default currency. */
  totalsCurrency: string | null;
  /** When and whether to remind before charges and trial ends. */
  reminders: ReminderSettings;
};

const DEFAULTS: AppSettings = {
  defaultCurrency: BASE_CURRENCY,
  favouriteCurrencies: [],
  rateCurrency: null,
  totalsCurrency: null,
  reminders: DEFAULT_REMINDER_SETTINGS,
};

const KEYS: Record<keyof AppSettings, string> = {
  defaultCurrency: 'default_currency',
  favouriteCurrencies: 'favourite_currencies',
  rateCurrency: 'rate_currency',
  totalsCurrency: 'totals_currency',
  reminders: 'reminders',
};

/**
 * The saved settings. Until you pick a default currency yourself, it is `fallbackCurrency` (the
 * phone region's currency), or USD.
 */
export async function getAppSettings(
  db: SQLiteDatabase,
  fallbackCurrency?: string | null,
): Promise<AppSettings> {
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
    defaultCurrency:
      stored[KEYS.defaultCurrency] === undefined && fallbackCurrency
        ? fallbackCurrency
        : read('defaultCurrency'),
    favouriteCurrencies: read('favouriteCurrencies'),
    rateCurrency: read('rateCurrency'),
    totalsCurrency: read('totalsCurrency'),
    // Fields added later fall back to their defaults.
    reminders: { ...DEFAULT_REMINDER_SETTINGS, ...read('reminders') },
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
