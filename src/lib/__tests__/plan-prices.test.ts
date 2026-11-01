import { PLAN_PRICES } from '@/constants/plan-prices';
import { KNOWN_SERVICES } from '@/constants/known-services';
import { planPricesFor, priceKeyFor, priceKeyForRegion } from '@/lib/plan-prices';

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

describe('priceKeyFor', () => {
  it('maps the phone region to a price list', () => {
    expect(priceKeyForRegion('GE')).toBe('GEL');
    expect(priceKeyForRegion('fr')).toBe('EUR');
    expect(priceKeyForRegion('JP')).toBeNull();
    expect(priceKeyForRegion(null)).toBeNull();
  });

  it('follows the region until you choose a default currency', () => {
    expect(
      priceKeyFor({ defaultCurrency: 'USD', defaultCurrencyChosen: false, region: 'KZ' }),
    ).toBe('KZT');
    expect(
      priceKeyFor({ defaultCurrency: 'USD', defaultCurrencyChosen: false, region: 'JP' }),
    ).toBe('USD');
    expect(priceKeyFor({ defaultCurrency: 'RUB', defaultCurrencyChosen: true, region: 'KZ' })).toBe(
      'RUB',
    );
  });
});
