/** Currency names, picker ordering and conversion into the base currency. No React or database code here. */
import { BASE_CURRENCY, CURRENCIES, DEFAULT_RATES } from '@/constants/currency';
import { CURRENCY_NAMES } from '@/constants/currency-names';
import { localizeNumber } from '@/lib/locale';
import type { Subscription } from '@/lib/subscription';

/** Units of each currency per 1 unit of the base currency (USD). */
export type Rates = Record<string, number>;

/** Built-in defaults, then downloaded rates, then the user's own rates on top. */
export function withDefaultRates(custom: Rates, live: Rates = {}): Rates {
  return { ...DEFAULT_RATES, ...live, ...custom, [BASE_CURRENCY]: 1 };
}

/** Converts minor units of `currency` into minor units of the base currency. */
export function toBaseMinor(amountMinor: number, currency: string, rates: Rates): number {
  if (currency === BASE_CURRENCY) return amountMinor;
  const rate = rates[currency];
  // An unknown currency is counted as is rather than dropped from the totals.
  if (!rate || rate <= 0) return amountMinor;
  return Math.round(amountMinor / rate);
}

/** The same subscriptions with prices converted to the base currency, for totals and analytics. */
export function inBaseCurrency(subs: Subscription[], rates: Rates): Subscription[] {
  return subs.map((sub) => ({
    ...sub,
    amountMinor: toBaseMinor(sub.amountMinor, sub.currency, rates),
    currency: BASE_CURRENCY,
  }));
}

/** The same subscriptions with prices converted to `to` at `rates`, for totals in any currency. */
export function inCurrency(subs: Subscription[], rates: Rates, to: string): Subscription[] {
  const into = to === BASE_CURRENCY ? 1 : rates[to];
  // Without a rate for the target, fall back to USD totals rather than wrong numbers.
  if (!into || into <= 0) return inBaseCurrency(subs, rates);
  return subs.map((sub) => ({
    ...sub,
    amountMinor:
      sub.currency === to
        ? sub.amountMinor
        : Math.round(toBaseMinor(sub.amountMinor, sub.currency, rates) * into),
    currency: to,
  }));
}

/** How many units of `to` one unit of `from` buys, or undefined when either rate is unknown. */
export function crossRate(rates: Rates, from: string, to: string): number | undefined {
  const a = rates[from];
  const b = rates[to];
  return a && b ? b / a : undefined;
}

/**
 * Settings shows rates as "1 `currency` in `shown`", but rates are stored per 1 USD. Says which
 * currency's stored rate a row edits, and what to store when you type `value` there. A USD row
 * edits the shown currency's rate; any other row edits its own, using the shown currency's
 * current rate to convert.
 */
export function storedRateFor(
  currency: string,
  shown: string,
  value: number,
  rates: Rates,
): { currency: string; perBase: number } | null {
  if (currency === BASE_CURRENCY) return { currency: shown, perBase: value };
  const shownPerBase = rates[shown];
  if (!shownPerBase) return null;
  return { currency, perBase: shownPerBase / value };
}

/** The currency whose stored rate a Settings row "1 `currency` in `shown`" reads and edits. */
export function rowRateCurrency(currency: string, shown: string): string {
  return currency === BASE_CURRENCY ? shown : currency;
}

/** Rounds a rate for display: 4 significant digits, more for tiny numbers. */
export function roundRate(rate: number): number {
  return Number(rate.toPrecision(rate >= 1 ? Math.max(4, Math.ceil(Math.log10(rate)) + 2) : 4));
}

/** Parses a rate typed by the user, like `92.5` or `92,5`. Returns null unless it is positive. */
export function parseRate(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 ? value : null;
}

/** "US Dollar" for "USD", or the code itself when the app doesn't know it. */
export function currencyName(code: string): string {
  return CURRENCY_NAMES[code] ?? code;
}

/** Matches the start of the code or any word of the name, ignoring case: "us", "dollar", "rub". */
export function matchesCurrency(code: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (code.toLowerCase().startsWith(q)) return true;
  const name = currencyName(code).toLowerCase();
  return name.startsWith(q) || name.split(/[\s-]+/).some((word) => word.startsWith(q));
}

export type CurrencySection = { key: 'favourites' | 'inUse' | 'all'; codes: string[] };

/**
 * Picker order: favourites in the user's order, then currencies other subscriptions already use
 * (A to Z), then every other currency A to Z. Each code appears once; empty sections are dropped.
 */
export function currencySections(options: {
  favourites: readonly string[];
  inUse: readonly string[];
  query: string;
  /** Kept in the list even if it isn't a known ISO code, such as one from an old import. */
  selected?: string;
}): CurrencySection[] {
  const seen = new Set<string>();
  const take = (codes: readonly string[]) =>
    codes.filter((code) => {
      if (seen.has(code)) return false;
      seen.add(code);
      return true;
    });

  const favourites = take(options.favourites);
  const inUse = take([...options.inUse].sort());
  const extra =
    options.selected && !CURRENCIES.includes(options.selected) ? [options.selected] : [];
  const all = take([...CURRENCIES, ...extra].sort());

  const filter = (codes: string[]) => codes.filter((code) => matchesCurrency(code, options.query));
  const sections: CurrencySection[] = [
    { key: 'favourites', codes: filter(favourites) },
    { key: 'inUse', codes: filter(inUse) },
    { key: 'all', codes: filter(all) },
  ];
  return sections.filter((section) => section.codes.length > 0);
}

/**
 * Short signs for currencies people are likely to pay in. A code missing here is written out
 * (CHF 12.00), so the amount is never ambiguous.
 */
const SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  GEL: '₾',
  RUB: '₽',
  KZT: '₸',
  AMD: '֏',
  TRY: '₺',
  UAH: '₴',
  ILS: '₪',
  INR: '₹',
  JPY: '¥',
  CNY: 'CN¥',
  KRW: '₩',
  VND: '₫',
  PHP: '₱',
  NGN: '₦',
  THB: '฿',
  PLN: 'zł',
  AZN: '₼',
  CAD: 'CA$',
  AUD: 'A$',
  NZD: 'NZ$',
  HKD: 'HK$',
  SGD: 'S$',
  BRL: 'R$',
  MXN: 'MX$',
};

/** The currency's sign, like ₾ for GEL, or null when it has no short sign the app knows. */
export function currencySymbol(code: string): string | null {
  return SYMBOLS[code] ?? null;
}

/** Digits after the point the currency is written with: 2 for most, 0 for JPY and the like. */
function fractionDigits(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
}

/** The amount with the currency's sign in front, like ₾55.00 or ₽3,490.00; else CHF 12.00. */
export function formatWithSymbol(amountMinor: number, currency: string): string {
  const digits = fractionDigits(currency);
  const number = localizeNumber(
    new Intl.NumberFormat('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amountMinor / 100),
  );
  const symbol = currencySymbol(currency);
  if (symbol) return `${amountMinor < 0 ? '-' : ''}${symbol}${number.replace('-', '')}`;
  return `${currency} ${number}`;
}
