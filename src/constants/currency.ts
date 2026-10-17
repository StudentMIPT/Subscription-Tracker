import { CURRENCY_NAMES } from '@/constants/currency-names';

/**
 * Totals and analytics are shown in this currency. Each subscription keeps its own currency and
 * is converted with the rates below.
 */
export const BASE_CURRENCY = 'USD';

/** Currencies a subscription can be priced in: every current ISO 4217 code. */
export const CURRENCIES = Object.keys(CURRENCY_NAMES);

/**
 * Approximate units of each currency per 1 USD, used until you enter your own rate in Settings.
 * The app is offline, so these are never updated automatically. Other currencies have no rate
 * until you enter one.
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
