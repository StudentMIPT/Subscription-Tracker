import { PLAN_PRICES } from '@/constants/plan-prices';
import { KNOWN_SERVICES } from '@/constants/known-services';
import { planPricesFor } from '@/lib/plan-prices';

describe('planPricesFor', () => {
  it('uses the price for the country of the default currency', () => {
    expect(planPricesFor('iCloud+', 'RUB')[0]).toEqual({
      plan: '50 GB',
      billing: 'month',
      price: '59',
      currency: 'RUB',
    });
  });

  it('falls back to the US price, ignoring case and spaces in the name', () => {
    const plans = planPricesFor(' claude ', 'GEL');
    expect(plans.length).toBeGreaterThan(0);
    expect(plans.every((p) => p.currency === 'USD')).toBe(true);
  });

  it('skips plans priced neither locally nor in the US, and unknown services', () => {
    expect(planPricesFor('Yandex Plus', 'GEL')).toEqual([]);
    expect(planPricesFor('Some local gym', 'USD')).toEqual([]);
  });

  it('only lists services that are suggested by name', () => {
    const names = new Set(KNOWN_SERVICES.map((s) => s.name));
    expect(Object.keys(PLAN_PRICES).filter((name) => !names.has(name))).toEqual([]);
  });
});
