/** Spending numbers for the Analytics tab, from the charge ledger. */
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';
import { addInterval, daysBetween, parseDateString } from '@/lib/subscription';

// ---------- Spending over time, from the charge ledger ----------

/**
 * Paid: a charge counts in the month it was taken. Spread: it is divided over the days it pays for,
 * so a yearly plan adds a twelfth to each month.
 */
export type AmountMode = 'paid' | 'spread';

/** An amount split into groups (such as categories), in the target currency. */
export type Stacked = {
  totalMinor: number;
  /** Amount per group. */
  groups: Record<string, number>;
};

export type MonthSpending = Stacked & {
  /** The 1st of the month. */
  month: Date;
};

/** What the colours of Spent per month, or the rows of Total spent, stand for. */
export type GroupBy =
  'category' | 'subcategory' | 'subscription' | 'paymentMethod' | 'country' | 'currency';

export const GROUP_BY_OPTIONS: readonly GroupBy[] = [
  'category',
  'subcategory',
  'subscription',
  'paymentMethod',
  'country',
  'currency',
];

/** Labels for charges that have no category, payment method or card country. */
export type GroupFallbacks = { noCategory: string; noPaymentMethod: string; noCountry: string };

/**
 * A charge's group under `groupBy`: a stable `key` (a subscription's id, so a rename keeps it
 * hidden; a subcategory with its category, so two "Other" subcategories stay apart) and the
 * `label` shown in the legend. Without a subcategory a charge falls back to its category.
 * `countryOf` gives a payment method's country from Settings.
 */
export function chargeGroup(
  charge: Charge,
  groupBy: GroupBy,
  fallbacks: GroupFallbacks,
  countryOf: (paymentMethod: string) => string = () => '',
): { key: string; label: string } {
  const category = charge.category || fallbacks.noCategory;
  switch (groupBy) {
    case 'subscription':
      return { key: `#${charge.subscriptionId}`, label: charge.name };
    case 'subcategory':
      return charge.subcategory
        ? { key: `${category} › ${charge.subcategory}`, label: charge.subcategory }
        : { key: category, label: category };
    case 'paymentMethod': {
      const method = charge.paymentMethod.trim() || fallbacks.noPaymentMethod;
      return { key: method, label: method };
    }
    case 'country': {
      const country = countryOf(charge.paymentMethod.trim()).trim() || fallbacks.noCountry;
      return { key: country, label: country };
    }
    case 'currency':
      return { key: charge.currency, label: charge.currency };
    default:
      return { key: category, label: category };
  }
}

/** Charges to count on the Analytics screen: per kind, the group keys to keep. Empty keeps all. */
export type ChargeFilter = Partial<Record<GroupBy, string[]>>;

/** Kinds in the order the filter lists them. */
export const FILTER_KINDS: readonly GroupBy[] = [
  'category',
  'subcategory',
  'subscription',
  'paymentMethod',
  'country',
  'currency',
];

/** Whether any value is picked. */
export function isFilterOn(filter: ChargeFilter): boolean {
  return filterCount(filter) > 0;
}

/** How many values are picked across all kinds. */
export function filterCount(filter: ChargeFilter): number {
  return FILTER_KINDS.reduce((sum, kind) => sum + (filter[kind]?.length ?? 0), 0);
}

/**
 * Whether a charge passes: for every kind with picked values, the charge's group must be one of
 * them (Entertainment or Music, and paid with Revolut).
 */
export function matchesFilter(
  charge: Charge,
  filter: ChargeFilter,
  fallbacks: GroupFallbacks,
  countryOf?: (paymentMethod: string) => string,
): boolean {
  return FILTER_KINDS.every((kind) => {
    const keys = filter[kind];
    if (!keys || keys.length === 0) return true;
    return keys.includes(chargeGroup(charge, kind, fallbacks, countryOf).key);
  });
}

/** Every value each kind takes in `charges`, sorted by label, for the filter's choices. */
export function filterChoices(
  charges: Charge[],
  fallbacks: GroupFallbacks,
  countryOf?: (paymentMethod: string) => string,
): Record<GroupBy, { key: string; label: string }[]> {
  const result = {} as Record<GroupBy, { key: string; label: string }[]>;
  for (const kind of FILTER_KINDS) {
    const seen = new Map<string, string>();
    for (const charge of charges) {
      // A charge without a subcategory has no subcategory to offer.
      if (kind === 'subcategory' && !charge.subcategory) continue;
      const group = chargeGroup(charge, kind, fallbacks, countryOf);
      if (!seen.has(group.key)) seen.set(group.key, group.label);
    }
    result[kind] = [...seen]
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key));
  }
  return result;
}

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
export function topGroups(months: Stacked[], limit: number): string[] {
  return groupTotals(months)
    .slice(0, limit)
    .map((group) => group.key);
}

/**
 * The same months with the groups `hide` says yes to taken out of both the groups and the totals,
 * for a chart where you switched some groups off.
 */
export function withoutGroups<T extends Stacked>(
  months: T[],
  hide: (group: string) => boolean,
): T[] {
  return months.map((month) => {
    const groups: Record<string, number> = {};
    let totalMinor = 0;
    for (const [group, amount] of Object.entries(month.groups)) {
      if (hide(group)) continue;
      groups[group] = amount;
      totalMinor += amount;
    }
    return { ...month, totalMinor, groups };
  });
}

/** Every group's total over `months`, biggest first; ties by key. */
export function groupTotals(months: Stacked[]): { key: string; totalMinor: number }[] {
  const totals = new Map<string, number>();
  for (const month of months) {
    for (const [group, amount] of Object.entries(month.groups)) {
      totals.set(group, (totals.get(group) ?? 0) + amount);
    }
  }
  return [...totals]
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, totalMinor]) => ({ key, totalMinor }));
}

/** The periods the Total spent card can cover; each ends with the current month. */
export type TotalsPeriod = 'month' | 'quarter' | 'year' | 'all' | 'custom';

export const TOTALS_PERIODS: readonly TotalsPeriod[] = [
  'month',
  'quarter',
  'year',
  'all',
  'custom',
];

/** `YYYY-MM` of a date's month. */
export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** The 1st of the month a `YYYY-MM` key names, or null when it isn't one. */
export function parseMonthKey(key: string | undefined): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(key ?? '');
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return new Date(Number(match[1]), month - 1, 1);
}

/**
 * The months a Total spent period covers, as its first month and how many months. A custom period
 * runs from `custom.from` to `custom.to` (both `YYYY-MM`, both included, swapped if reversed);
 * a missing end defaults to the last 12 months.
 */
export function periodRange(
  period: TotalsPeriod,
  today: Date,
  charges: Charge[],
  custom: { from?: string; to?: string } = {},
): { from: Date; months: number } {
  if (period !== 'custom') {
    const from = periodStart(period, today, charges);
    return { from, months: monthsBetween(from, today) };
  }
  const a = parseMonthKey(custom.from) ?? periodStart('year', today, charges);
  const b = parseMonthKey(custom.to) ?? new Date(today.getFullYear(), today.getMonth(), 1);
  const [from, to] = a <= b ? [a, b] : [b, a];
  return { from, months: monthsBetween(from, to) };
}

/**
 * The first month a Total spent period covers: this month, the last 3 or 12 months (this one
 * included), or the month of the first charge for all time.
 */
export function periodStart(
  period: Exclude<TotalsPeriod, 'custom'>,
  today: Date,
  charges: Charge[],
): Date {
  const back = { month: 0, quarter: 2, year: 11 } as const;
  if (period !== 'all') return new Date(today.getFullYear(), today.getMonth() - back[period], 1);
  const first = charges.length > 0 ? parseDateString(charges[0].date) : null;
  const start = first ?? today;
  return new Date(start.getFullYear(), start.getMonth(), 1);
}

/** Months from the month of `from` up to and including the month of `to`. */
export function monthsBetween(from: Date, to: Date): number {
  return Math.max(1, monthIndex(to, from) + 1);
}

/** How many groups get their own colour unless you pick them yourself. */
export const AUTO_GROUPS = 5;

/**
 * The groups that get their own colour, in colour order: the ones you `picked` that have spending
 * in `months` (at most `max`), or, when you picked none, the `AUTO_GROUPS` biggest.
 */
export function chartGroupKeys(
  months: Stacked[],
  picked: string[] | undefined,
  max: number,
): string[] {
  if (picked === undefined) return topGroups(months, Math.min(AUTO_GROUPS, max));
  const present = new Set(groupTotals(months).map((g) => g.key));
  return picked.filter((key) => present.has(key)).slice(0, max);
}

export type SpendingSummary = {
  /** The last 12 months, ending with the current one (which includes charges still ahead). */
  months: MonthSpending[];
  /** The months after the current one, from the schedule: what is planned to be charged. */
  ahead: MonthSpending[];
  thisMonthMinor: number;
  last12Minor: number;
  /** Average over the months since spending began, at most the last 12. */
  averageMinor: number;
  /** The 12 months before those, or null when nothing was spent then. */
  previous12Minor: number | null;
};

/**
 * Headline numbers, the 12-month series and the `aheadMonths` planned months after it for the
 * Analytics tab. The headline numbers count only the 12 months up to now. `charges` must reach the
 * end of the planned months for those to be complete.
 */
export function spendingSummary(
  charges: Charge[],
  convert: Converter,
  today: Date,
  mode: AmountMode,
  groupOf?: (charge: Charge) => string,
  aheadMonths = 0,
): SpendingSummary {
  const series = spendingByMonth(charges, convert, {
    from: new Date(today.getFullYear(), today.getMonth() - 23, 1),
    months: 24 + aheadMonths,
    mode,
    groupOf,
  });
  const all = series.slice(0, 24);
  const previous = all.slice(0, 12);
  const months = all.slice(12);
  const sum = (list: MonthSpending[]) => list.reduce((total, m) => total + m.totalMinor, 0);
  const last12Minor = sum(months);
  const previous12Minor = sum(previous);
  const firstSpent = all.findIndex((m) => m.totalMinor > 0);
  const activeMonths = firstSpent === -1 ? 1 : Math.min(12, all.length - firstSpent);
  return {
    months,
    ahead: series.slice(24),
    thisMonthMinor: months[months.length - 1].totalMinor,
    last12Minor,
    averageMinor: Math.round(last12Minor / activeMonths),
    previous12Minor: previous12Minor > 0 ? previous12Minor : null,
  };
}
