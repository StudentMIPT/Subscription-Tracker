/** Spending numbers for the Analytics tab. Only subscriptions being paid for now (active) count. */
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';
import {
  addInterval,
  daysBetween,
  monthlyCostMinor,
  parseDateString,
  paidUntil,
  statusOn,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';

export type CategoryTotal = { category: string; monthlyMinor: number };
export type MonthTotal = { month: Date; totalMinor: number };

function paying(subs: Subscription[], today = new Date()): Subscription[] {
  return subs.filter((s) => !s.archived && statusOn(s, today) === 'active');
}

/** Monthly cost per category, biggest first. */
export function totalsByCategory(subs: Subscription[]): CategoryTotal[] {
  const totals = new Map<string, number>();
  for (const sub of paying(subs)) {
    totals.set(sub.category, (totals.get(sub.category) ?? 0) + monthlyCostMinor(sub));
  }
  return [...totals]
    .map(([category, total]) => ({ category, monthlyMinor: Math.round(total) }))
    .sort((a, b) => b.monthlyMinor - a.monthlyMinor || a.category.localeCompare(b.category));
}

/** The most expensive subscriptions by monthly cost. */
export function mostExpensive(subs: Subscription[], limit = 5): Subscription[] {
  return paying(subs)
    .sort((a, b) => monthlyCostMinor(b) - monthlyCostMinor(a) || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * What will actually be charged in each of the next `months` calendar months, starting with the
 * current one. Unlike the monthly average, a yearly plan shows up in full in the month it renews.
 */
export function upcomingByMonth(subs: Subscription[], today: Date, months = 6): MonthTotal[] {
  const result: MonthTotal[] = Array.from({ length: months }, (_, i) => ({
    month: new Date(today.getFullYear(), today.getMonth() + i, 1),
    totalMinor: 0,
  }));
  const end = new Date(today.getFullYear(), today.getMonth() + months, 1);

  for (const sub of paying(subs, today)) {
    const first = upcomingChargeDate(sub, today);
    if (!first) continue;
    // A pause or cancel dated ahead stops the charges from that day.
    const stop = paidUntil(sub);
    for (let i = 0; ; i += 1) {
      const charge = addInterval(first, i * sub.billingCount, sub.billingUnit);
      if (charge >= end || (stop && charge >= stop)) break;
      const index =
        (charge.getFullYear() - today.getFullYear()) * 12 + charge.getMonth() - today.getMonth();
      result[index].totalMinor += sub.amountMinor;
    }
  }
  return result;
}

// ---------- Spending over time, from the charge ledger ----------

/**
 * Paid: a charge counts in the month it was taken. Spread: it is divided over the days it pays for,
 * so a yearly plan adds a twelfth to each month.
 */
export type AmountMode = 'paid' | 'spread';

export type MonthSpending = {
  /** The 1st of the month. */
  month: Date;
  totalMinor: number;
  /** Amount per group (such as a category), in the target currency. */
  groups: Record<string, number>;
};

function monthIndex(date: Date, first: Date): number {
  return (date.getFullYear() - first.getFullYear()) * 12 + date.getMonth() - first.getMonth();
}

/**
 * Spending per calendar month for `months` months starting with the month of `from`, in the
 * converter's currency, split by `groupOf`. Totals are rounded to minor units.
 */
export function spendingByMonth(
  charges: Charge[],
  convert: Converter,
  options: {
    from: Date;
    months: number;
    mode: AmountMode;
    groupOf?: (charge: Charge) => string;
  },
): MonthSpending[] {
  const first = new Date(options.from.getFullYear(), options.from.getMonth(), 1);
  const result: MonthSpending[] = Array.from({ length: options.months }, (_, i) => ({
    month: new Date(first.getFullYear(), first.getMonth() + i, 1),
    totalMinor: 0,
    groups: {},
  }));
  const groupOf = options.groupOf ?? (() => '');
  const put = (index: number, group: string, amount: number) => {
    const bucket = result[index];
    if (!bucket) return;
    bucket.totalMinor += amount;
    bucket.groups[group] = (bucket.groups[group] ?? 0) + amount;
  };

  for (const charge of charges) {
    const date = parseDateString(charge.date);
    if (!date) continue;
    const amount = convert(charge.amountMinor, charge.currency, charge.date);
    const group = groupOf(charge);
    if (options.mode === 'paid') {
      put(monthIndex(date, first), group, amount);
      continue;
    }
    const end = addInterval(date, charge.billingCount, charge.billingUnit);
    const days = daysBetween(date, end);
    if (days <= 0) {
      put(monthIndex(date, first), group, amount);
      continue;
    }
    // Walk the months the period covers and give each its share of days.
    let cursor = date;
    while (cursor < end) {
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      const sliceEnd = nextMonth < end ? nextMonth : end;
      put(monthIndex(cursor, first), group, (amount * daysBetween(cursor, sliceEnd)) / days);
      cursor = sliceEnd;
    }
  }

  for (const bucket of result) {
    bucket.totalMinor = Math.round(bucket.totalMinor);
    for (const key of Object.keys(bucket.groups))
      bucket.groups[key] = Math.round(bucket.groups[key]);
  }
  return result;
}

/**
 * The `limit` groups with the largest total over `months`, biggest first. Everything else is meant
 * to be shown together as one "everything else" group.
 */
export function topGroups(months: MonthSpending[], limit: number): string[] {
  const totals = new Map<string, number>();
  for (const month of months) {
    for (const [group, amount] of Object.entries(month.groups)) {
      totals.set(group, (totals.get(group) ?? 0) + amount);
    }
  }
  return [...totals]
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([group]) => group);
}

export type SpendingSummary = {
  /** The last 12 months, ending with the current one (which includes charges still ahead). */
  months: MonthSpending[];
  thisMonthMinor: number;
  last12Minor: number;
  /** Average over the months since spending began, at most the last 12. */
  averageMinor: number;
  /** The 12 months before those, or null when nothing was spent then. */
  previous12Minor: number | null;
};

/** Headline numbers and the 12-month series for the Analytics tab. */
export function spendingSummary(
  charges: Charge[],
  convert: Converter,
  today: Date,
  mode: AmountMode,
  groupOf?: (charge: Charge) => string,
): SpendingSummary {
  const all = spendingByMonth(charges, convert, {
    from: new Date(today.getFullYear(), today.getMonth() - 23, 1),
    months: 24,
    mode,
    groupOf,
  });
  const previous = all.slice(0, 12);
  const months = all.slice(12);
  const sum = (list: MonthSpending[]) => list.reduce((total, m) => total + m.totalMinor, 0);
  const last12Minor = sum(months);
  const previous12Minor = sum(previous);
  const firstSpent = all.findIndex((m) => m.totalMinor > 0);
  const activeMonths = firstSpent === -1 ? 1 : Math.min(12, all.length - firstSpent);
  return {
    months,
    thisMonthMinor: months[months.length - 1].totalMinor,
    last12Minor,
    averageMinor: Math.round(last12Minor / activeMonths),
    previous12Minor: previous12Minor > 0 ? previous12Minor : null,
  };
}
