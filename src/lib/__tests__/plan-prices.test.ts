import { PLAN_PRICES } from '@/constants/plan-prices';
import { KNOWN_SERVICES } from '@/constants/known-services';
import { planPricesFor, priceLocationFor } from '@/lib/plan-prices';

describe('planPricesFor', () => {
  it('uses the price for your country', () => {
    expect(planPricesFor('iCloud+', { country: 'RU', currency: 'RUB' })[0]).toEqual({
      plan: '50 GB',
      billing: 'month',
      price: '59',
      currency: 'RUB',
    });
  });

  it('falls back to the US price, ignoring case and spaces in the name', () => {
    const plans = planPricesFor(' claude ', { country: 'GE', currency: 'GEL' });
    expect(plans.length).toBeGreaterThan(0);
    expect(plans.every((p) => p.currency === 'USD')).toBe(true);
  });

  it('skips plans priced neither locally nor in the US, and unknown services', () => {
    expect(planPricesFor('Yandex Plus', { country: 'GE', currency: 'GEL' })).toEqual([]);
    expect(planPricesFor('Some local gym', { country: 'US', currency: 'USD' })).toEqual([]);
  });

  it('only lists services that are suggested by name', () => {
    const names = new Set(KNOWN_SERVICES.map((s) => s.name));
    expect(Object.keys(PLAN_PRICES).filter((name) => !names.has(name))).toEqual([]);
  });
});

describe('price location', () => {
  it("uses your currency's country when your own country has no price", () => {
    // France isn't in the list, so euro prices come from Germany.
    expect(planPricesFor('Netflix', { country: 'FR', currency: 'EUR' })).toEqual(
      planPricesFor('Netflix', { country: 'DE', currency: 'EUR' }),
    );
    expect(planPricesFor('Netflix', { country: null, currency: 'EUR' })[0].currency).toBe('EUR');
  });

  it("keeps the phone's country only while the default currency is its own", () => {
    const region = { country: 'KZ', currency: 'KZT' };
    expect(priceLocationFor({ defaultCurrency: 'KZT', region })).toEqual({
      country: 'KZ',
      currency: 'KZT',
    });
    expect(priceLocationFor({ defaultCurrency: 'RUB', region })).toEqual({
      country: null,
      currency: 'RUB',
    });
  });
});
