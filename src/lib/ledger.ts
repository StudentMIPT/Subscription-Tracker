/**
 * Every charge of every subscription as a dated list, past and ahead: the source for analytics
 * charts. Built from the schedule, plan changes, pauses and cancels, and logged bills. Nothing here
 * is stored; it is recomputed from the subscriptions. No React or database code here.
 */
import type { Payment } from '@/lib/payments';
import {
  addInterval,
  afterScheduledPlan,
  paidUntil,
  parseDateString,
  toDateString,
  type BillingUnit,
  type PastPlan,
  type Subscription,
} from '@/lib/subscription';

export type Charge = {
  subscriptionId: number;
  name: string;
  /** `YYYY-MM-DD`. */
  date: string;
  amountMinor: number;
  currency: string;
  category: string;
  subcategory: string;
  paymentMethod: string;
  /** The billing period the charge pays for, used to spread it across months. */
  billingCount: number;
  billingUnit: BillingUnit;
  /** True for a bill logged by hand; false for a charge taken from the schedule. */
  logged: boolean;
};

type Schedule = Pick<Subscription, 'nextChargeDate' | 'billingCount' | 'billingUnit'>;

/**
 * Charge dates on the schedule through `nextChargeDate` (followed in both directions) that fall on
 * or after `from` and before `until`.
 */
export function chargeDates(schedule: Schedule, from: Date, until: Date): Date[] {
  const anchor = parseDateString(schedule.nextChargeDate);
  if (!anchor || schedule.billingCount < 1 || from >= until) return [];
  const at = (k: number) => addInterval(anchor, k * schedule.billingCount, schedule.billingUnit);
  // Jump close to `from` first, so a daily plan started years ago doesn't walk day by day.
  let k = Math.floor(periodsBetween(anchor, from, schedule) - 1);
  while (at(k) > from) k -= 1;
  while (at(k) < from) k += 1;
  const dates: Date[] = [];
  for (let date = at(k); date < until; k += 1, date = at(k)) dates.push(date);
  return dates;
}

/** Roughly how many billing periods lie from `a` to `b`; only used as a starting guess. */
function periodsBetween(a: Date, b: Date, schedule: Schedule): number {
  const days = (b.getTime() - a.getTime()) / 86_400_000;
  const unitDays = { day: 1, week: 7, month: 30.44, year: 365.25 }[schedule.billingUnit];
  return days / (unitDays * schedule.billingCount);
}

export type LedgerInput = {
  subscription: Subscription;
  pastPlans: PastPlan[];
  payments: Payment[];
};

/**
 * One subscription's charges before `until`, oldest first. Past plans run over their own dates and
 * the current plan from `planSince`; nothing after a pause or cancel date. A subscription with
 * logged bills counts those bills up to `today` and its estimate after that. Without a start date
 * the history starts at the first known charge. Archived subscriptions keep their past charges but
 * get none after `today`.
 */
export function subscriptionCharges(
  { subscription: stored, pastPlans: storedPast, payments }: LedgerInput,
  today: Date,
  until: Date,
): Charge[] {
  // A plan change scheduled ahead counts from its date, as if it were already saved.
  const scheduled = afterScheduledPlan(stored);
  const sub = scheduled?.subscription ?? stored;
  const pastPlans = scheduled ? [scheduled.replaced, ...storedPast] : storedPast;
  const start = parseDateString(sub.startDate) ?? parseDateString(sub.nextChargeDate);
  if (!start) return [];
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const stop = paidUntil(sub);
  let end = stop && stop < until ? stop : until;
  if (sub.archived && end > tomorrow) end = tomorrow;

  const charge = (
    date: Date,
    plan: Schedule & { amountMinor: number; currency: string; paymentMethod: string },
    logged = false,
  ): Charge => ({
    subscriptionId: sub.id,
    name: sub.name,
    date: toDateString(date),
    amountMinor: plan.amountMinor,
    currency: plan.currency,
    category: sub.category,
    subcategory: sub.subcategory,
    paymentMethod: plan.paymentMethod,
    billingCount: plan.billingCount,
    billingUnit: plan.billingUnit,
    logged,
  });

  const charges: Charge[] = [];
  const add = (
    plan: Schedule & { amountMinor: number; currency: string; paymentMethod: string },
    from: Date,
    to: Date,
  ) => {
    const a = from < start ? start : from;
    const b = to < end ? to : end;
    for (const date of chargeDates(plan, a, b)) charges.push(charge(date, plan));
  };

  const bills = sub.variableAmount
    ? payments.filter((p) => {
        const paid = parseDateString(p.paidOn);
        return paid !== null && paid < tomorrow && paid < end;
      })
    : [];

  if (bills.length > 0) {
    for (const bill of bills) {
      charges.push(
        charge(
          parseDateString(bill.paidOn)!,
          { ...sub, amountMinor: bill.amountMinor, currency: bill.currency },
          true,
        ),
      );
    }
    // Ahead of today the usual amount (the estimate) stands in for bills not logged yet.
    if (scheduled) {
      const switchOn = parseDateString(scheduled.replaced.endsOn)!;
      add(scheduled.replaced, tomorrow, switchOn);
      add(sub, switchOn > tomorrow ? switchOn : tomorrow, end);
    } else add(sub, tomorrow, end);
  } else {
    for (const past of pastPlans) {
      const ends = parseDateString(past.endsOn);
      if (ends) add(past, parseDateString(past.startsOn) ?? start, ends);
    }
    add(sub, parseDateString(sub.planSince) ?? start, end);
  }
  return charges.sort((a, b) => a.date.localeCompare(b.date));
}

/** Every subscription's charges before `until`, oldest first. */
export function buildLedger(inputs: LedgerInput[], today: Date, until: Date): Charge[] {
  return inputs
    .flatMap((input) => subscriptionCharges(input, today, until))
    .sort((a, b) => a.date.localeCompare(b.date) || a.subscriptionId - b.subscriptionId);
}

/**
 * What the schedule will charge from `today` up to, but not including, `days` days later, added up
 * as is: convert the subscriptions to one currency first. Archived subscriptions aren't counted.
 */
export function dueWithinMinor(subscriptions: Subscription[], today: Date, days: number): number {
  const from = toDateString(today);
  const until = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  let total = 0;
  for (const subscription of subscriptions) {
    if (subscription.archived) continue;
    // Only charges still ahead are read, and those come from the current plan alone.
    const charges = subscriptionCharges(
      { subscription, pastPlans: [], payments: [] },
      today,
      until,
    );
    for (const charge of charges) if (charge.date >= from) total += charge.amountMinor;
  }
  return total;
}
