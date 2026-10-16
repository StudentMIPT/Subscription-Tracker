import { inBaseCurrency, parseRate, toBaseMinor, withDefaultRates } from '@/lib/currency';
import type { Subscription } from '@/lib/subscription';

const rates = withDefaultRates({ RUB: 100 });

describe('toBaseMinor', () => {
  it('converts with units per USD and keeps USD as is', () => {
    expect(toBaseMinor(49900, 'RUB', rates)).toBe(499);
    expect(toBaseMinor(1299, 'USD', rates)).toBe(1299);
  });

  it('counts an unknown currency as is instead of dropping it', () => {
    expect(toBaseMinor(1000, 'XYZ', rates)).toBe(1000);
  });
});

describe('withDefaultRates', () => {
  it('puts the user rates over the defaults and pins USD to 1', () => {
    expect(withDefaultRates({ RUB: 95, USD: 3 })).toMatchObject({ RUB: 95, USD: 1, EUR: 0.86 });
  });
});

describe('inBaseCurrency', () => {
  it('returns copies priced in USD', () => {
    const sub = { id: 1, amountMinor: 30000, currency: 'RUB' } as Subscription;
    expect(inBaseCurrency([sub], rates)).toEqual([{ ...sub, amountMinor: 300, currency: 'USD' }]);
    expect(sub.amountMinor).toBe(30000);
  });
});

describe('parseRate', () => {
  it('accepts positive numbers with a dot or comma', () => {
    expect(parseRate('92.5')).toBe(92.5);
    expect(parseRate(' 0,86 ')).toBe(0.86);
  });

  it('rejects zero and non-numbers', () => {
    expect(parseRate('0')).toBeNull();
    expect(parseRate('abc')).toBeNull();
    expect(parseRate('')).toBeNull();
  });
});
