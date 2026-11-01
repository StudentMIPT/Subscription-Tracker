import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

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
  onSubscriptionsChanged,
} from '@/db/subscriptions';
import { withDefaultRates, type Rates } from '@/lib/currency';
import type { HistoryEntry } from '@/lib/history';
import type { LedgerInput } from '@/lib/ledger';
import type { LiveRates } from '@/lib/live-rates';
import type { RateSnapshot } from '@/lib/rate-history';
import type { Payment } from '@/lib/payments';
import { deviceRegion } from '@/lib/device-region';
import { priceLocationFor, type PriceLocation } from '@/lib/plan-prices';
import type { PaymentMethod } from '@/lib/payment-methods';
import { activePaymentMethods, type PastPlan, type Subscription } from '@/lib/subscription';

/** Bumps a counter on every write so the queries below re-run. */
function useChangeVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => onSubscriptionsChanged(() => setVersion((v) => v + 1)), []);
  return version;
}

/** All subscriptions, or `null` while loading. */
export function useSubscriptions(): Subscription[] | null {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [items, setItems] = useState<Subscription[] | null>(null);

  useEffect(() => {
    let active = true;
    listSubscriptions(db).then((rows) => {
      if (active) setItems(rows);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return items;
}

/**
 * One subscription: `undefined` while loading, `null` if it doesn't exist. Re-reads after a
 * Change plan, so the edit screen shows the new plan.
 */
export function useSubscription(id: number): Subscription | null | undefined {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [item, setItem] = useState<Subscription | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getSubscription(db, id).then((row) => {
      if (active) setItem(row);
    });
    return () => {
      active = false;
    };
  }, [db, id, version]);

  return item;
}

/** Bills logged for one subscription, newest first. */
export function usePayments(id: number): Payment[] {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [payments, setPayments] = useState<Payment[]>([]);

  useEffect(() => {
    let active = true;
    listPayments(db, id).then((rows) => {
      if (active) setPayments(rows);
    });
    return () => {
      active = false;
    };
  }, [db, id, version]);

  return payments;
}

/** Past plans and the change log of one subscription, newest first. */
export function useHistory(id: number): { pastPlans: PastPlan[]; events: HistoryEntry[] } {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [history, setHistory] = useState<{ pastPlans: PastPlan[]; events: HistoryEntry[] }>({
    pastPlans: [],
    events: [],
  });

  useEffect(() => {
    let active = true;
    Promise.all([listPastPlans(db, id), listEvents(db, id)]).then(([pastPlans, events]) => {
      if (active) setHistory({ pastPlans, events });
    });
    return () => {
      active = false;
    };
  }, [db, id, version]);

  return history;
}

/** Categories with their subcategories, in display order. Empty while loading. */
export function useCategoryTree(): CategoryNode[] {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [tree, setTree] = useState<CategoryNode[]>([]);

  useEffect(() => {
    let active = true;
    listCategoryTree(db).then((rows) => {
      if (active) setTree(rows);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return tree;
}

/** Exchange rates (units per 1 USD): defaults, then downloaded rates, then the user's own. */
export function useRates(): Rates {
  const live = useLiveRates();
  return withDefaultRates(useCustomRates() ?? {}, live?.rates);
}

/** The last downloaded rates, or `null` if there are none (or while loading). */
export function useLiveRates(): LiveRates | null {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [live, setLive] = useState<LiveRates | null>(null);

  useEffect(() => {
    let active = true;
    getLiveRates(db).then((value) => {
      if (active) setLive(value);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return live;
}

/** Only the rates the user typed in, for the Settings screen. */
export function useCustomRates(): Rates | null {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [custom, setCustom] = useState<Rates | null>(null);

  useEffect(() => {
    let active = true;
    listCustomRates(db).then((rows) => {
      if (active) setCustom(rows);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return custom;
}

/** Saved payment methods, active ones first. Empty while loading. */
export function usePaymentMethods(): PaymentMethod[] {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);

  useEffect(() => {
    let active = true;
    listPaymentMethods(db).then((rows) => {
      if (active) setMethods(rows);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return methods;
}

/**
 * App-wide choices from Settings, or `null` while loading. The default currency follows the
 * phone's region until you pick one.
 */
export function useAppSettings(): AppSettings | null {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    let active = true;
    getAppSettings(db, deviceRegion().currency).then((value) => {
      if (active) setSettings(value);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return settings;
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
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [inputs, setInputs] = useState<LedgerInput[] | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([listSubscriptions(db), listAllPastPlans(db), listAllPayments(db)]).then(
      ([subscriptions, pastPlans, payments]) => {
        if (!active) return;
        setInputs(
          subscriptions.map((subscription) => ({
            subscription,
            pastPlans: pastPlans.get(subscription.id) ?? [],
            payments: payments.get(subscription.id) ?? [],
          })),
        );
      },
    );
    return () => {
      active = false;
    };
  }, [db, version]);

  return inputs;
}

/** Every saved day of exchange rates, oldest first. Empty while loading. */
export function useRateHistory(): RateSnapshot[] {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [history, setHistory] = useState<RateSnapshot[]>([]);

  useEffect(() => {
    let active = true;
    listRateHistory(db).then((rows) => {
      if (active) setHistory(rows);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return history;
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
