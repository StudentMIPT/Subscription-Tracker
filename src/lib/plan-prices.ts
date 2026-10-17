/** Picking a suggested plan price for a service. No React or database code here. */
import { PLAN_PRICES, type ServicePlan } from '@/constants/plan-prices';

/** Used when a service has no price for the default currency's country. */
const FALLBACK_CURRENCY = 'USD';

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
