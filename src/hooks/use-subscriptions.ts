import { BASE_CURRENCY } from '@/constants/currency';
import { listCategoryTree, type CategoryNode } from '@/db/categories';
import { getLiveRates, listRateHistory } from '@/db/live-rates';
import { listAllPayments, listPayments } from '@/db/payments';
import { listPaymentMethods } from '@/db/payment-methods';
import { getAppSettings, type AppSettings } from '@/db/settings';
import {
  getSubscription,
  listAllPastPlans,
  listEvents,
  listPastPlans,
  listCustomRates,
  listSubscriptions,
} from '@/db/subscriptions';
import { useQuery, type Query } from '@/hooks/use-query';
import { withDefaultRates, type Rates } from '@/lib/currency';
import type { HistoryEntry } from '@/lib/history';
import type { LedgerInput } from '@/lib/ledger';
import type { LiveRates } from '@/lib/live-rates';
import type { RateSnapshot } from '@/lib/rate-history';
import type { Payment } from '@/lib/payments';
import { deviceRegion } from '@/lib/device-region';
import { priceLocationFor, type PriceLocation } from '@/lib/plan-prices';
import type { PaymentMethod } from '@/lib/payment-methods';
import {
  activePaymentMethods,
  formatMoney,
  type PastPlan,
  type Subscription,
} from '@/lib/subscription';

// Each query is read once however many screens show it, and again only after a write to one of
// its topics (see `useQuery`). The empty values below are shared, so "still loading" looks the
// same from one render to the next.

type History = { pastPlans: PastPlan[]; events: HistoryEntry[] };

const NO_PAYMENTS: Payment[] = [];
const NO_HISTORY: History = { pastPlans: [], events: [] };
const NO_CATEGORIES: CategoryNode[] = [];
const NO_METHODS: PaymentMethod[] = [];
const NO_SNAPSHOTS: RateSnapshot[] = [];

const SUBSCRIPTIONS: Query<Subscription[]> = {
  key: 'subscriptions',
  topics: ['subscriptions'],
  load: listSubscriptions,
};

const CATEGORY_TREE: Query<CategoryNode[]> = {
  key: 'categoryTree',
  topics: ['categories'],
  load: listCategoryTree,
};

const LIVE_RATES: Query<LiveRates | null> = {
  key: 'liveRates',
  topics: ['rates'],
  load: getLiveRates,
};

const CUSTOM_RATES: Query<Rates> = {
  key: 'customRates',
  topics: ['rates'],
  load: listCustomRates,
};

const RATES: Query<Rates> = {
  key: 'rates',
  topics: ['rates'],
  load: async (db) => {
    const [custom, live] = await Promise.all([listCustomRates(db), getLiveRates(db)]);
    return withDefaultRates(custom, live?.rates);
  },
};

/** Built-in rates, shown until the saved ones are read. */
const DEFAULT_RATES = withDefaultRates({});

const PAYMENT_METHODS: Query<PaymentMethod[]> = {
  key: 'paymentMethods',
  topics: ['paymentMethods'],
  load: listPaymentMethods,
};

const APP_SETTINGS: Query<AppSettings> = {
  key: 'appSettings',
  topics: ['settings'],
  load: (db) => getAppSettings(db, deviceRegion().currency),
};

const LEDGER_INPUTS: Query<LedgerInput[]> = {
  key: 'ledgerInputs',
  topics: ['subscriptions', 'payments'],
  load: async (db) => {
    const [subscriptions, pastPlans, payments] = await Promise.all([
      listSubscriptions(db),
      listAllPastPlans(db),
      listAllPayments(db),
    ]);
    return subscriptions.map((subscription) => ({
      subscription,
      pastPlans: pastPlans.get(subscription.id) ?? [],
      payments: payments.get(subscription.id) ?? [],
    }));
  },
};

const RATE_HISTORY: Query<RateSnapshot[]> = {
  key: 'rateHistory',
  topics: ['rateHistory'],
  load: listRateHistory,
};

/** All subscriptions, or `null` while loading. */
export function useSubscriptions(): Subscription[] | null {
  return useQuery(SUBSCRIPTIONS) ?? null;
}

/**
 * One subscription: `undefined` while loading, `null` if it doesn't exist. Re-reads after a
 * Change plan, so the edit screen shows the new plan.
 */
export function useSubscription(id: number): Subscription | null | undefined {
  return useQuery<Subscription | null>({
    key: `subscription:${id}`,
    topics: ['subscriptions'],
    load: (db) => getSubscription(db, id),
  });
}

/** Bills logged for one subscription, newest first. */
export function usePayments(id: number): Payment[] {
  return (
    useQuery<Payment[]>({
      key: `payments:${id}`,
      topics: ['payments'],
      load: (db) => listPayments(db, id),
    }) ?? NO_PAYMENTS
  );
}

/** Past plans and the change log of one subscription, newest first. */
export function useHistory(id: number): History {
  return (
    useQuery<History>({
      key: `history:${id}`,
      topics: ['subscriptions'],
      load: async (db) => {
        const [pastPlans, events] = await Promise.all([listPastPlans(db, id), listEvents(db, id)]);
        return { pastPlans, events };
      },
    }) ?? NO_HISTORY
  );
}

/** Categories with their subcategories, in display order. Empty while loading. */
export function useCategoryTree(): CategoryNode[] {
  return useQuery(CATEGORY_TREE) ?? NO_CATEGORIES;
}

/** Exchange rates (units per 1 USD): defaults, then downloaded rates, then the user's own. */
export function useRates(): Rates {
  return useQuery(RATES) ?? DEFAULT_RATES;
}

/** The last downloaded rates, or `null` if there are none (or while loading). */
export function useLiveRates(): LiveRates | null {
  return useQuery(LIVE_RATES) ?? null;
}

/** Only the rates the user typed in, for the Settings screen. */
export function useCustomRates(): Rates | null {
  return useQuery(CUSTOM_RATES) ?? null;
}

/** Saved payment methods, active ones first. Empty while loading. */
export function usePaymentMethods(): PaymentMethod[] {
  return useQuery(PAYMENT_METHODS) ?? NO_METHODS;
}

/**
 * App-wide choices from Settings, or `null` while loading. The default currency follows the
 * phone's region until you pick one.
 */
export function useAppSettings(): AppSettings | null {
  return useQuery(APP_SETTINGS) ?? null;
}

/**
 * What the form's pickers and suggestions need: favourite currencies, currencies in use, which
 * ones have a rate, payment methods of active subscriptions, and which country's plan prices to
 * suggest.
 */
export function useFormOptions(): {
  favouriteCurrencies: string[];
  currenciesInUse: string[];
  hasRate: (currency: string) => boolean;
  paymentMethods: string[];
  priceLocation: PriceLocation;
} {
  const subscriptions = useSubscriptions();
  const settings = useAppSettings();
  const rates = useRates();
  const saved = usePaymentMethods();
  const inactive = new Set(saved.filter((m) => !m.active).map((m) => m.name));
  // Most used first, then saved active methods no subscription uses yet.
  const paymentMethods = [
    ...new Set([
      ...activePaymentMethods(subscriptions ?? []).filter((name) => !inactive.has(name)),
      ...saved.filter((m) => m.active).map((m) => m.name),
    ]),
  ];
  const currenciesInUse = [...new Set((subscriptions ?? []).map((sub) => sub.currency))];
  return {
    favouriteCurrencies: settings?.favouriteCurrencies ?? [],
    currenciesInUse,
    hasRate: (currency) => (rates[currency] ?? 0) > 0,
    paymentMethods,
    priceLocation: priceLocationFor({
      defaultCurrency: settings?.defaultCurrency ?? BASE_CURRENCY,
      region: deviceRegion(),
    }),
  };
}

/**
 * Every subscription with its past plans and logged bills, for the charge ledger, or `null` while
 * loading.
 */
export function useLedgerInputs(): LedgerInput[] | null {
  return useQuery(LEDGER_INPUTS) ?? null;
}

/** Every saved day of exchange rates, oldest first. Empty while loading. */
export function useRateHistory(): RateSnapshot[] {
  return useQuery(RATE_HISTORY) ?? NO_SNAPSHOTS;
}

/**
 * The currency totals and analytics are shown in: the Settings choice, else the default currency.
 * USD when that currency has no exchange rate, since totals in it can't be worked out.
 */
export function useTotalsCurrency(): string {
  const settings = useAppSettings();
  const rates = useRates();
  const chosen = settings?.totalsCurrency ?? settings?.defaultCurrency ?? BASE_CURRENCY;
  return (rates[chosen] ?? 0) > 0 ? chosen : BASE_CURRENCY;
}

/**
 * Formats a total (the list's monthly total, Analytics, a month in the calendar): whole units
 * unless Settings asks for cents. Single prices use `formatMoney` and keep their cents.
 */
export function useFormatTotal(): (amountMinor: number, currency: string) => string {
  const settings = useAppSettings();
  const whole = !(settings?.totalsCents ?? false);
  return (amountMinor, currency) => formatMoney(amountMinor, currency, { whole });
}
