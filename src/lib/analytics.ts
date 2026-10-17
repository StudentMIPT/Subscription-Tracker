/** Spending numbers for the Analytics tab. Only subscriptions being paid for now (active) count. */
import {
  addInterval,
  monthlyCostMinor,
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
