/** Bills logged for subscriptions whose amount differs every time, and estimates from them. */
import { parseDateString, type Spending } from '@/lib/subscription';

export type Payment = {
  id: number;
  subscriptionId: number;
  /** `YYYY-MM-DD` the bill was paid. */
  paidOn: string;
  amountMinor: number;
  currency: string;
};

/** How many recent bills the estimate averages when last year's bill for the month is unknown. */
export const ESTIMATE_BILLS = 3;

/**
 * The expected amount of the bill due on `due`: the bill from the same month a year earlier when
 * there is one (heating in winter, cooling in summer), otherwise the average of the latest
 * `ESTIMATE_BILLS` bills, otherwise `fallback`. Only bills in `currency` count.
 */
export function estimateAmount(
  payments: Payment[],
  due: Date,
  currency: string,
  fallback: number,
): number {
  const bills = payments
    .filter((p) => p.currency === currency && parseDateString(p.paidOn))
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn));
  if (bills.length === 0) return fallback;

  const lastYear = `${due.getFullYear() - 1}-${String(due.getMonth() + 1).padStart(2, '0')}`;
  const sameMonth = bills.filter((p) => p.paidOn.startsWith(lastYear));
  if (sameMonth.length > 0) return average(sameMonth);
  return average(bills.slice(0, ESTIMATE_BILLS));
}

function average(bills: Payment[]): number {
  return Math.round(bills.reduce((sum, p) => sum + p.amountMinor, 0) / bills.length);
}

/** Logged bills up to `today`, totalled per currency. */
export function paymentsSpent(payments: Payment[], today: Date): Spending[] {
  const totals = new Map<string, Spending>();
  for (const p of payments) {
    const paid = parseDateString(p.paidOn);
    if (!paid || paid > today) continue;
    const total = totals.get(p.currency) ?? { currency: p.currency, amountMinor: 0, charges: 0 };
    total.amountMinor += p.amountMinor;
    total.charges += 1;
    totals.set(p.currency, total);
  }
  return [...totals.values()];
}
