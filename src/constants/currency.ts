/**
 * Totals and analytics are shown in this currency. Each subscription keeps its own currency and
 * is converted with the rates below.
 */
export const BASE_CURRENCY = 'USD';

/** Currencies a subscription can be priced in. All of them use 2 decimal places. */
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'RUB', 'KZT', 'TRY', 'GEL', 'AMD', 'AED'] as const;

/**
 * Approximate units of each currency per 1 USD, used until you enter your own rate in Settings.
 * The app is offline, so these are never updated automatically.
 */
export const DEFAULT_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.86,
  GBP: 0.75,
  RUB: 80,
  KZT: 530,
  TRY: 42,
  GEL: 2.7,
  AMD: 385,
  AED: 3.6725,
};
