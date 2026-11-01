/** Picking a suggested plan price for a service. No React or database code here. */
import { PLAN_PRICES, type ServicePlan } from '@/constants/plan-prices';

/** Used when a service has no price for the default currency's country. */
const FALLBACK_CURRENCY = 'USD';

/** Euro countries; prices for them use the German price list. */
const EURO_REGIONS = new Set(
  'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' '),
);

/** The other countries the price list covers, by region code. */
const REGION_PRICE_KEYS: Record<string, string> = {
  US: 'USD',
  GB: 'GBP',
  RU: 'RUB',
  KZ: 'KZT',
  TR: 'TRY',
  GE: 'GEL',
  AM: 'AMD',
  AE: 'AED',
};

/**
 * Which price list fits the phone's region (like "GE" or "DE"), or null when the list doesn't
 * cover that country.
 */
export function priceKeyForRegion(region: string | null | undefined): string | null {
  if (!region) return null;
  const code = region.toUpperCase();
  if (EURO_REGIONS.has(code)) return 'EUR';
  return REGION_PRICE_KEYS[code] ?? null;
}

/**
 * The price list to suggest from: the phone's region until you choose a default currency
 * yourself, then the country of that currency.
 */
export function priceKeyFor(options: {
  defaultCurrency: string;
  defaultCurrencyChosen: boolean;
  region: string | null | undefined;
}): string {
  if (options.defaultCurrencyChosen) return options.defaultCurrency;
  return priceKeyForRegion(options.region) ?? options.defaultCurrency;
}

export type PlanPrice = {
  plan: string;
  billing: ServicePlan['billing'];
  /** As typed in the price field, like "7.99" or "2990". */
  price: string;
  currency: string;
};

/**
 * Suggested plans for a service, priced for the country of `defaultCurrency` (RUB → Russia,
 * EUR → Germany…). A plan with no price there falls back to its US price. Empty for services
 * the list doesn't cover.
 */
export function planPricesFor(service: string, defaultCurrency: string): PlanPrice[] {
  const key = service.trim().toLowerCase();
  const entry = Object.entries(PLAN_PRICES).find(([name]) => name.toLowerCase() === key);
  if (!entry) return [];
  return entry[1].flatMap((plan) => {
    const local = plan.prices[defaultCurrency] ?? plan.prices[FALLBACK_CURRENCY];
    return local
      ? [{ plan: plan.plan, billing: plan.billing, price: local.price, currency: local.currency }]
      : [];
  });
}
