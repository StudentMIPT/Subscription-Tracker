import {
  currencyName,
  currencySections,
  inBaseCurrency,
  matchesCurrency,
  parseRate,
  toBaseMinor,
  withDefaultRates,
} from '@/lib/currency';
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

  it('puts downloaded rates over the defaults and your own over both', () => {
    expect(withDefaultRates({ RUB: 95 }, { RUB: 81, EUR: 0.9, AMD: 390 })).toMatchObject({
      RUB: 95,
      EUR: 0.9,
      AMD: 390,
      GBP: 0.75,
    });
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

describe('currency picker helpers', () => {
  it('names currencies and falls back to the code', () => {
    expect(currencyName('USD')).toBe('US Dollar');
    expect(currencyName('XYZ')).toBe('XYZ');
  });

  it('matches the code or a word of the name', () => {
    expect(matchesCurrency('USD', 'us')).toBe(true);
    expect(matchesCurrency('USD', 'dollar')).toBe(true);
    expect(matchesCurrency('RUB', 'Rub')).toBe(true);
    expect(matchesCurrency('RUB', 'ble')).toBe(false);
    expect(matchesCurrency('EUR', '')).toBe(true);
  });

  it('orders favourites, then currencies in use, then the rest, each once', () => {
    const sections = currencySections({
      favourites: ['RUB', 'USD'],
      inUse: ['USD', 'GEL', 'EUR'],
      query: '',
    });
    expect(sections.map((s) => s.key)).toEqual(['favourites', 'inUse', 'all']);
    expect(sections[0].codes).toEqual(['RUB', 'USD']);
    expect(sections[1].codes).toEqual(['EUR', 'GEL']);
    expect(sections[2].codes).not.toContain('USD');
    expect(sections[2].codes[0]).toBe('AED');
    expect(sections[2].codes.length).toBeGreaterThan(140);
  });

  it('filters every section and drops empty ones', () => {
    const sections = currencySections({ favourites: ['RUB'], inUse: ['GEL'], query: 'dollar' });
    expect(sections.map((s) => s.key)).toEqual(['all']);
    expect(sections[0].codes).toContain('USD');
    expect(sections[0].codes).toContain('CAD');
  });

  it('keeps an unknown selected currency in the list', () => {
    const sections = currencySections({ favourites: [], inUse: [], query: '', selected: 'XYZ' });
    expect(sections[0].codes).toContain('XYZ');
  });
});
