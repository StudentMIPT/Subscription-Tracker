/**
 * The payment calendar on the Subscriptions tab: a month as weeks of days, and each day's charges
 * from the ledger in one currency. No React or database code here.
 */
import { BASE_CURRENCY } from '@/constants/currency';
import { toBaseMinor, type Rates } from '@/lib/currency';
import { buildLedger, type Charge, type LedgerInput } from '@/lib/ledger';
import { localizeNumber } from '@/lib/locale';
import { toDateString } from '@/lib/subscription';

/** A charge with its amount also in the totals currency. */
export type CalendarCharge = Charge & {
  /** The amount in the totals currency, at today's rates. */
  shownMinor: number;
  /** True for a charge before today: already paid. */
  past: boolean;
};

export type CalendarDay = {
  /** `YYYY-MM-DD`. */
  date: string;
  /** Day of the month, 1 to 31. */
  day: number;
  charges: CalendarCharge[];
  /** The day's charges added up in the totals currency. */
  totalMinor: number;
  /**
   * The day's charges added up per currency they are paid in, the biggest (in the totals
   * currency) first.
   */
  byCurrency: CurrencyAmount[];
};

export type CurrencyAmount = { currency: string; amountMinor: number; shownMinor: number };

export type CalendarMonth = {
  /** Weeks of 7 cells; null for the days outside the month. */
  weeks: (CalendarDay | null)[][];
  /** Every day of the month that has a charge, in date order. */
  chargeDays: CalendarDay[];
  /** Charges before today, in the totals currency. */
  paidMinor: number;
  /** Charges from today on, in the totals currency. */
  dueMinor: number;
};

/** The first day of the month `offset` months after `today`'s. */
export function monthStart(today: Date, offset = 0): Date {
  return new Date(today.getFullYear(), today.getMonth() + offset, 1);
}

/** `amountMinor` of `from` in minor units of `to`; unknown rates count the amount as is. */
export function convertMinor(amountMinor: number, from: string, to: string, rates: Rates): number {
  if (from === to) return amountMinor;
  const into = to === BASE_CURRENCY ? 1 : rates[to];
  if (!into || into <= 0) return toBaseMinor(amountMinor, from, rates);
  return Math.round(toBaseMinor(amountMinor, from, rates) * into);
}

/**
 * Weekday indexes (0 = Sunday) in the order a week is shown, starting on `firstWeekday`, which
 * counts like the phone's calendar setting: 1 = Sunday, 2 = Monday, … 7 = Saturday.
 */
export function weekdayOrder(firstWeekday: number): number[] {
  const first =
    Number.isInteger(firstWeekday) && firstWeekday >= 1 && firstWeekday <= 7 ? firstWeekday - 1 : 0;
  return Array.from({ length: 7 }, (_, i) => (first + i) % 7);
}

/**
 * The month starting at `month` with every charge on it, past ones from the ledger (logged bills
 * and past plans included) and the rest from the schedule. Amounts are shown in `currency`.
 */
export function calendarMonth(
  inputs: LedgerInput[],
  month: Date,
  today: Date,
  rates: Rates,
  currency: string,
  firstWeekday = 1,
): CalendarMonth {
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const until = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const startKey = toDateString(start);
  const todayKey = toDateString(today);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  const days: CalendarDay[] = Array.from({ length: daysInMonth }, (_, i) => ({
    date: toDateString(new Date(month.getFullYear(), month.getMonth(), i + 1)),
    day: i + 1,
    charges: [],
    totalMinor: 0,
    byCurrency: [],
  }));

  let paidMinor = 0;
  let dueMinor = 0;
  for (const charge of buildLedger(inputs, today, until)) {
    if (charge.date < startKey) continue;
    const day = days[Number(charge.date.slice(8, 10)) - 1];
    if (!day) continue;
    const shownMinor = convertMinor(charge.amountMinor, charge.currency, currency, rates);
    const past = charge.date < todayKey;
    day.charges.push({ ...charge, shownMinor, past });
    day.totalMinor += shownMinor;
    const same = day.byCurrency.find((a) => a.currency === charge.currency);
    if (same) {
      same.amountMinor += charge.amountMinor;
      same.shownMinor += shownMinor;
    } else {
      day.byCurrency.push({
        currency: charge.currency,
        amountMinor: charge.amountMinor,
        shownMinor,
      });
    }
    if (past) paidMinor += shownMinor;
    else dueMinor += shownMinor;
  }
  for (const day of days) {
    day.charges.sort((a, b) => b.shownMinor - a.shownMinor);
    day.byCurrency.sort((a, b) => b.shownMinor - a.shownMinor);
  }

  const order = weekdayOrder(firstWeekday);
  const lead = order.indexOf(start.getDay());
  const cells: (CalendarDay | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return {
    weeks,
    chargeDays: days.filter((d) => d.charges.length > 0),
    paidMinor,
    dueMinor,
  };
}

/**
 * A short amount for a day cell, without the currency: 2.49 → "2.5", 9.99 → "10", 1,250 → "1.3k",
 * 2,400,000 → "2.4M". Small amounts keep one decimal so €2.49 doesn't read as €2.
 */
export function compactAmount(amountMinor: number): string {
  const units = amountMinor / 100;
  const short = (value: number, suffix: string) => {
    const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
    return localizeNumber(`${rounded}${suffix}`);
  };
  if (units >= 999_500) return short(units / 1_000_000, 'M');
  if (units >= 999.5) return short(units / 1_000, 'k');
  if (units < 9.95) return localizeNumber(String(Math.round(units * 10) / 10));
  return String(Math.round(units));
}
