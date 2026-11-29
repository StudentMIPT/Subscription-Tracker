import { formatAmountInput, formatMoney, parseAmount } from '@/lib/subscription';
import { formatWithSymbol } from '@/lib/currency';
import { formatDay } from '@/lib/history';
import {
  formatDate,
  formatTime,
  localizeNumber,
  setFormatPrefs,
  US_FORMAT,
  type FormatPrefs,
} from '@/lib/locale';

const GERMAN: FormatPrefs = { dayFirst: true, decimal: ',', group: '.', hour12: false };
const RUSSIAN: FormatPrefs = { dayFirst: true, decimal: ',', group: ' ', hour12: false };

beforeEach(() => setFormatPrefs(US_FORMAT));
afterAll(() => setFormatPrefs(US_FORMAT));

const date = new Date(2026, 10, 16);

describe('formatDate', () => {
  it('writes the month first in US style', () => {
    expect(formatDate(date, { month: 'short', day: true, year: true })).toBe('Nov 16, 2026');
    expect(formatDate(date, { month: 'short', day: true })).toBe('Nov 16');
    expect(formatDate(date, { weekday: 'short', month: 'short', day: true })).toBe('Mon, Nov 16');
    expect(formatDate(date, { weekday: 'short', month: 'short', day: true, year: true })).toBe(
      'Mon, Nov 16, 2026',
    );
    expect(formatDate(date, { month: 'long', year: true })).toBe('November 2026');
  });

  it('writes the day first where the phone does', () => {
    setFormatPrefs(GERMAN);
    expect(formatDate(date, { month: 'short', day: true, year: true })).toBe('16 Nov 2026');
    expect(formatDate(date, { month: 'short', day: true })).toBe('16 Nov');
    expect(formatDate(date, { weekday: 'short', month: 'short', day: true })).toBe('Mon 16 Nov');
    expect(formatDate(date, { month: 'long', year: true })).toBe('November 2026');
    expect(formatDay('2026-10-17')).toBe('17 Oct 2026');
  });
});

describe('numbers', () => {
  it('keeps US separators by default', () => {
    expect(formatMoney(123456, 'USD')).toBe('$1,234.56');
    expect(formatAmountInput(999)).toBe('9.99');
  });

  it('uses the phone separators', () => {
    setFormatPrefs(GERMAN);
    expect(formatMoney(123456, 'USD')).toBe('$1.234,56');
    expect(formatWithSymbol(349000, 'RUB')).toBe('₽3.490,00');
    expect(formatAmountInput(999)).toBe('9,99');
    expect(parseAmount(formatAmountInput(999))).toBe(999);
    setFormatPrefs(RUSSIAN);
    expect(localizeNumber('1,234.5k')).toBe('1 234,5k');
  });
});

describe('formatTime', () => {
  it('follows the 12- or 24-hour clock', () => {
    expect(formatTime(9, 0)).toBe('9:00 AM');
    expect(formatTime(0, 5)).toBe('12:05 AM');
    expect(formatTime(21, 30)).toBe('9:30 PM');
    setFormatPrefs(GERMAN);
    expect(formatTime(9, 0)).toBe('09:00');
    expect(formatTime(21, 30)).toBe('21:30');
  });
});
