/** Search, filters and order for the Subscriptions list. No React or database code here. */
import {
  statusOn,
  STATUSES,
  upcomingChargeDate,
  type Subscription,
  type SubscriptionStatus,
} from '@/lib/subscription';

/** Search and filters appear once you have at least this many subscriptions (archived not counted). */
export const FILTERS_FROM = 8;

export type ListFilter = {
  query: string;
  /** Empty means any status. */
  statuses: SubscriptionStatus[];
  /** Empty means any category. */
  categories: string[];
};

export const NO_FILTER: ListFilter = { query: '', statuses: [], categories: [] };

export function isFiltering(filter: ListFilter): boolean {
  return filter.query.trim() !== '' || filter.statuses.length > 0 || filter.categories.length > 0;
}

/**
 * The subscriptions that match: the query in the name, plan, category, subcategory, payment method
 * or notes (any case), and one of the chosen statuses (as of `today`) and categories.
 */
export function filterSubscriptions(
  subs: Subscription[],
  filter: ListFilter,
  today: Date,
): Subscription[] {
  const words = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return subs.filter((sub) => {
    if (filter.statuses.length > 0 && !filter.statuses.includes(statusOn(sub, today))) return false;
    if (filter.categories.length > 0 && !filter.categories.includes(sub.category)) return false;
    if (words.length === 0) return true;
    const text = [sub.name, sub.plan, sub.category, sub.subcategory, sub.paymentMethod, sub.notes]
      .join(' ')
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** Statuses and categories worth offering as filters: the ones the subscriptions use, in order. */
export function filterOptions(
  subs: Subscription[],
  today: Date,
): { statuses: SubscriptionStatus[]; categories: string[] } {
  const statuses = new Set(subs.map((s) => statusOn(s, today)));
  const counts = new Map<string, number>();
  for (const sub of subs) {
    if (sub.category) counts.set(sub.category, (counts.get(sub.category) ?? 0) + 1);
  }
  return {
    statuses: STATUSES.filter((s) => statuses.has(s)),
    // Most used first, so the useful ones are visible without scrolling.
    categories: [...counts]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([category]) => category),
  };
}

// ---------- Order ----------

/**
 * How the list is ordered. In every order, trial and active come first, then paused, then
 * cancelled. `category` puts a header over each category, the costliest category first.
 */
export type ListOrder = 'next' | 'cost' | 'name' | 'category';

export const LIST_ORDERS: ListOrder[] = ['next', 'cost', 'name', 'category'];

export type ListSection = {
  /** The category, or null for an ungrouped list. */
  title: string | null;
  /** Monthly cost of the section's active subscriptions, in the totals currency. */
  monthlyMinor: number;
  subscriptions: Subscription[];
};

const STATUS_RANK: Record<SubscriptionStatus, number> = {
  trial: 0,
  active: 0,
  paused: 1,
  cancelled: 2,
};

/**
 * The subscriptions in the chosen order, as sections. `costOf` gives each one's monthly cost in
 * one currency, so subscriptions in different currencies compare.
 */
export function orderSubscriptions(
  subs: Subscription[],
  order: ListOrder,
  today: Date,
  costOf: (sub: Subscription) => number,
): ListSection[] {
  const next = (s: Subscription) => upcomingChargeDate(s, today)?.getTime() ?? Infinity;
  const byName = (a: Subscription, b: Subscription) => a.name.localeCompare(b.name);
  const within = (a: Subscription, b: Subscription) =>
    STATUS_RANK[statusOn(a, today)] - STATUS_RANK[statusOn(b, today)] ||
    (order === 'cost' ? costOf(b) - costOf(a) : order === 'name' ? 0 : next(a) - next(b)) ||
    byName(a, b);
  const sorted = [...subs].sort(within);
  const activeCost = (list: Subscription[]) =>
    Math.round(
      list.filter((s) => statusOn(s, today) === 'active').reduce((sum, s) => sum + costOf(s), 0),
    );

  if (order !== 'category') {
    return sorted.length > 0
      ? [{ title: null, monthlyMinor: activeCost(sorted), subscriptions: sorted }]
      : [];
  }
  const groups = new Map<string, Subscription[]>();
  for (const sub of sorted) {
    const key = sub.category || '';
    groups.set(key, [...(groups.get(key) ?? []), sub]);
  }
  return [...groups]
    .map(([title, list]) => ({ title, monthlyMinor: activeCost(list), subscriptions: list }))
    .sort((a, b) => b.monthlyMinor - a.monthlyMinor || a.title.localeCompare(b.title));
}
