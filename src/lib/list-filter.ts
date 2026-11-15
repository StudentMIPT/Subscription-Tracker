/** Search and filters for the Subscriptions list. No React or database code here. */
import { statusOn, STATUSES, type Subscription, type SubscriptionStatus } from '@/lib/subscription';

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
