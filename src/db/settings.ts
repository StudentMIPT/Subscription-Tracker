import type { SQLiteDatabase } from 'expo-sqlite';

import { BASE_CURRENCY } from '@/constants/currency';
import { notifyChanged } from '@/db/changes';
import type { AmountMode, ChargeFilter, GroupBy, TotalsPeriod } from '@/lib/analytics';
import { LIST_ORDERS, NO_FILTER, type ListFilter, type ListOrder } from '@/lib/list-filter';
import { normalizeCharts, type ChartDef } from '@/lib/charts';
import { DEFAULT_REMINDER_SETTINGS, pruneDone, type ReminderSettings } from '@/lib/reminders';
import { STATUSES } from '@/lib/subscription';

/**
 * Screen-wide Analytics choices: the When paid / Spread toggle and the Filter. The other fields
 * are how Spent per month and Total spent were set up before charts could be customized; they
 * seed the ready-made charts the first time.
 */
export type ChartSettings = {
  mode: AmountMode;
  groupBy: GroupBy;
  /** Legend items switched off, per grouping, by group key. */
  hidden: Partial<Record<GroupBy, string[]>>;
  /**
   * Groups you picked to get their own colour, per grouping, in colour order. Missing means the
   * biggest ones are picked automatically.
   */
  picked: Partial<Record<GroupBy, string[]>>;
  /** Groups left out of the chart entirely (not even in Everything else), per grouping. */
  excluded: Partial<Record<GroupBy, string[]>>;
  /** Which charges the whole Analytics screen counts. */
  filter: ChargeFilter;
  /** The Total spent card: what it adds up by and over which period. */
  totals: {
    groupBy: GroupBy;
    period: TotalsPeriod;
    /** The custom period's first and last month, `YYYY-MM`. */
    from?: string;
    to?: string;
  };
};

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  mode: 'paid',
  groupBy: 'category',
  hidden: {},
  picked: {},
  excluded: {},
  filter: {},
  totals: { groupBy: 'category', period: 'year' },
};

/** How the Subscriptions tab shows subscriptions. */
export type SubscriptionsView = 'list' | 'calendar';

/** Which amounts the payment calendar shows: as they will be paid, or in the totals currency. */
export type CalendarAmounts = 'original' | 'converted';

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
  /** Screen-wide choices on the Analytics tab. */
  analyticsChart: ChartSettings;
  /** The charts on the Analytics tab, in order; null until you change one. */
  analyticsCharts: ChartDef[] | null;
  /** The Subscriptions tab's last choice of list or payment calendar. */
  subscriptionsView: SubscriptionsView;
  /** How the payment calendar shows each payment's amount. */
  calendarAmounts: CalendarAmounts;
  /** The Subscriptions list's last order. */
  listOrder: ListOrder;
  /** The Subscriptions list's last status and category filters (the search text is not kept). */
  listFilter: ListFilter;
  /** Rows in another currency also show the amount in the totals currency. */
  rowConverted: boolean;
  /** Totals show cents; off rounds them to whole units. Single prices always keep cents. */
  totalsCents: boolean;
  /** Charges whose reminder you marked Done, by reminder key (`id:YYYY-MM-DD`). */
  remindersDone: string[];
};

const DEFAULTS: AppSettings = {
  defaultCurrency: BASE_CURRENCY,
  favouriteCurrencies: [],
  rateCurrency: null,
  totalsCurrency: null,
  reminders: DEFAULT_REMINDER_SETTINGS,
  analyticsChart: DEFAULT_CHART_SETTINGS,
  analyticsCharts: null,
  subscriptionsView: 'list',
  calendarAmounts: 'original',
  listOrder: 'next',
  listFilter: NO_FILTER,
  rowConverted: true,
  totalsCents: false,
  remindersDone: [],
};

const KEYS: Record<keyof AppSettings, string> = {
  defaultCurrency: 'default_currency',
  favouriteCurrencies: 'favourite_currencies',
  rateCurrency: 'rate_currency',
  totalsCurrency: 'totals_currency',
  reminders: 'reminders',
  analyticsChart: 'analytics_chart',
  analyticsCharts: 'analytics_charts',
  subscriptionsView: 'subscriptions_view',
  calendarAmounts: 'calendar_amounts',
  listOrder: 'list_order',
  listFilter: 'list_filter',
  rowConverted: 'row_converted',
  totalsCents: 'totals_cents',
  remindersDone: 'reminders_done',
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
    analyticsChart: {
      ...DEFAULT_CHART_SETTINGS,
      ...read('analyticsChart'),
      totals: { ...DEFAULT_CHART_SETTINGS.totals, ...read('analyticsChart').totals },
    },
    analyticsCharts: normalizeCharts(read('analyticsCharts')),
    subscriptionsView: read('subscriptionsView') === 'calendar' ? 'calendar' : 'list',
    calendarAmounts: read('calendarAmounts') === 'converted' ? 'converted' : 'original',
    listOrder: LIST_ORDERS.includes(read('listOrder')) ? read('listOrder') : 'next',
    listFilter: normalizeListFilter(read('listFilter')),
    rowConverted: read('rowConverted') !== false,
    totalsCents: read('totalsCents') === true,
    remindersDone: Array.isArray(read('remindersDone'))
      ? read('remindersDone').filter((key) => typeof key === 'string')
      : [],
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
  notifyChanged('settings');
}

function normalizeListFilter(value: unknown): ListFilter {
  if (!value || typeof value !== 'object') return NO_FILTER;
  const { statuses, categories } = value as Partial<ListFilter>;
  const strings = (list: unknown) =>
    Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string') : [];
  return {
    query: '',
    statuses: STATUSES.filter((status) => strings(statuses).includes(status)),
    categories: strings(categories),
  };
}

/** Stops the reminder for a charge: no more repeats, and it leaves the open list. */
export async function markReminderDone(db: SQLiteDatabase, key: string): Promise<void> {
  const { remindersDone } = await getAppSettings(db);
  if (remindersDone.includes(key)) return;
  await setAppSetting(db, 'remindersDone', [...pruneDone(remindersDone, new Date()), key]);
}
