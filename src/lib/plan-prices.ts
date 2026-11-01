/** Picking a suggested plan price for a service. No React or database code here. */
import { PLAN_PRICES, type ServicePlan } from '@/constants/plan-prices';

/** Used when neither your country nor your currency's country has a price. */
const FALLBACK_COUNTRY = 'US';

/** The country whose prices stand in for a currency when your own country has none. */
const CURRENCY_COUNTRIES: Record<string, string> = {
  USD: 'US',
  EUR: 'DE',
  GBP: 'GB',
  RUB: 'RU',
  KZT: 'KZ',
  TRY: 'TR',
  GEL: 'GE',
  AMD: 'AM',
  AED: 'AE',
};

export type PlanPrice = {
  plan: string;
  billing: ServicePlan['billing'];
  /** As typed in the price field, like "7.99" or "2990". */
  price: string;
  currency: string;
};

/** Where to price plans for: a country (region code) if known, and the default currency. */
export type PriceLocation = { country: string | null; currency: string };

/**
 * Suggested plans for a service. Each plan is priced for `country`, else for the country of
 * `currency` (EUR → Germany…), else for the US. Empty for services the list doesn't cover.
 */
export function planPricesFor(service: string, where: PriceLocation): PlanPrice[] {
  const key = service.trim().toLowerCase();
  const entry = Object.entries(PLAN_PRICES).find(([name]) => name.toLowerCase() === key);
  if (!entry) return [];
  const countries = [
    where.country?.toUpperCase(),
    CURRENCY_COUNTRIES[where.currency],
    FALLBACK_COUNTRY,
  ];
  return entry[1].flatMap((plan) => {
    const code = countries.find((c) => c && plan.prices[c]);
    const local = code ? plan.prices[code] : undefined;
    return local
      ? [{ plan: plan.plan, billing: plan.billing, price: local.price, currency: local.currency }]
      : [];
  });
}

/**
 * The phone's country counts while the default currency is still the one that comes with it;
 * once you choose another currency, prices follow that currency's country instead.
 */
export function priceLocationFor(options: {
  defaultCurrency: string;
  region: { country: string | null; currency: string | null };
}): PriceLocation {
  const { defaultCurrency, region } = options;
  return {
    country: region.currency === defaultCurrency ? region.country : null,
    currency: defaultCurrency,
  };
}
