/** Domain types and pure helpers for subscriptions. No React or database code here. */
import { formatPrefs, localizeNumber } from '@/lib/locale';

export type BillingUnit = 'day' | 'week' | 'month' | 'year';

export type SubscriptionStatus = 'trial' | 'active' | 'paused' | 'cancelled';

export const STATUSES: SubscriptionStatus[] = ['trial', 'active', 'paused', 'cancelled'];

export const BILLING_UNITS: BillingUnit[] = ['day', 'week', 'month', 'year'];

/** The flat categories of the first version, seeded by migration 1. See `STARTER_CATEGORY_TREE`. */
export const STARTER_CATEGORIES = [
  'Video',
  'Music',
  'Software',
  'Cloud',
  'News',
  'Fitness',
  'Other',
] as const;

export type BillingPreset = 'weekly' | 'monthly' | 'quarterly' | 'yearly' | 'custom';

export const BILLING_PRESETS: Record<
  Exclude<BillingPreset, 'custom'>,
  { count: number; unit: BillingUnit }
> = {
  weekly: { count: 1, unit: 'week' },
  monthly: { count: 1, unit: 'month' },
  quarterly: { count: 3, unit: 'month' },
  yearly: { count: 1, unit: 'year' },
};

export type Subscription = {
  id: number;
  name: string;
  /** An emoji shown as the icon, or empty for the first letter of the name. */
  icon: string;
  /** Optional plan or tier, such as Pro or Family. Empty when not set. */
  plan: string;
  /** Price in minor units (cents), to avoid floating point errors. */
  amountMinor: number;
  currency: string;
  billingCount: number;
  billingUnit: BillingUnit;
  /** First known charge date, `YYYY-MM-DD`. Later charges are derived from it. */
  nextChargeDate: string;
  /** When it started, `YYYY-MM-DD`, or empty when unknown. Used for total spent. */
  startDate: string;
  category: string;
  /** Optional, one of the category's subcategories. Empty when not set. */
  subcategory: string;
  paymentMethod: string;
  status: SubscriptionStatus;
  /**
   * For paused and cancelled: the day it stops being paid, `YYYY-MM-DD`. A future date means it is
   * still paid until then. Empty when unknown or not paused or cancelled.
   */
  statusSince: string;
  /** The day the current plan and price started, or empty when it is the original one. */
  planSince: string;
  notes: string;
  /**
   * Days before a charge or trial end to remind, overriding Settings; `null` uses Settings and
   * -1 (`REMINDER_OFF`) turns reminders off for this subscription.
   */
  reminderDays: number | null;
  /** Once, or again until Done, overriding Settings; `null` uses Settings. */
  reminderStyle: 'once' | 'untilDone' | null;
  /** Your own words shown in this subscription's reminders, like "Top up the card". */
  reminderNote: string;
  /** Bills like electricity that differ every time: `amountMinor` is then the estimate. */
  variableAmount: boolean;
  /** A plan or price change saved ahead of its date, or null. It takes over on its `startsOn`. */
  scheduledPlan: ScheduledPlan | null;
  archived: boolean;
};

/** A Change plan dated in the future: the plan and price that start on `startsOn`. */
export type ScheduledPlan = {
  plan: string;
  amountMinor: number;
  currency: string;
  billingCount: number;
  billingUnit: BillingUnit;
  paymentMethod: string;
  /** `YYYY-MM-DD`, after today when saved: the first charge on the new plan. */
  startsOn: string;
};

export type SubscriptionInput = Omit<
  Subscription,
  'id' | 'archived' | 'planSince' | 'scheduledPlan'
>;

/** Paused and cancelled stop payments; a future `statusSince` means not yet. */
export function stopsPaying(status: SubscriptionStatus): boolean {
  return status === 'paused' || status === 'cancelled';
}

/** The day payments stop, if the subscription is paused or cancelled with a known date. */
export function paidUntil(sub: Pick<Subscription, 'status' | 'statusSince'>): Date | null {
  return stopsPaying(sub.status) ? parseDateString(sub.statusSince) : null;
}

/** The status that applies on `day`: a pause or cancel dated later still counts as active. */
export function statusOn(
  sub: Pick<Subscription, 'status' | 'statusSince'>,
  day: Date,
): SubscriptionStatus {
  const until = paidUntil(sub);
  if (until && until > startOfDay(day)) return 'active';
  return sub.status;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function presetFor(count: number, unit: BillingUnit): BillingPreset {
  for (const [preset, value] of Object.entries(BILLING_PRESETS)) {
    if (value.count === count && value.unit === unit) {
      return preset as BillingPreset;
    }
  }
  return 'custom';
}

// ---------- Dates (local calendar days, stored as YYYY-MM-DD) ----------

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parses `YYYY-MM-DD` as a local date at midnight. Returns null for anything else. */
export function parseDateString(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

/** Adds `count` units to a date. Month and year steps clamp to the last day of the month. */
export function addInterval(date: Date, count: number, unit: BillingUnit): Date {
  switch (unit) {
    case 'day':
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);
    case 'week':
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count * 7);
    case 'month':
    case 'year': {
      const months = unit === 'year' ? count * 12 : count;
      const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(date.getDate(), lastDay));
      return target;
    }
  }
}

/**
 * The first charge on or after `today`, counting whole billing periods from the stored date.
 * Each step is computed from the original date so a charge on the 31st stays on the 31st
 * in long months instead of drifting to the 28th.
 */
export function upcomingChargeDate(
  sub: Pick<Subscription, 'nextChargeDate' | 'billingCount' | 'billingUnit'>,
  today: Date,
): Date | null {
  const anchor = parseDateString(sub.nextChargeDate);
  if (!anchor || sub.billingCount < 1) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let periods = 0;
  let date = anchor;
  while (date < start) {
    periods += 1;
    date = addInterval(anchor, periods * sub.billingCount, sub.billingUnit);
  }
  return date;
}

/**
 * The latest charge on or before `today` on the schedule through the stored date, as YYYY-MM-DD.
 * Used as a start date for subscriptions saved before start dates existed.
 */
export function lastChargeOnOrBefore(
  sub: Pick<Subscription, 'nextChargeDate' | 'billingCount' | 'billingUnit'>,
  today: Date,
): string {
  const anchor = parseDateString(sub.nextChargeDate);
  if (!anchor || sub.billingCount < 1) return sub.nextChargeDate;
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const at = (periods: number) => addInterval(anchor, periods * sub.billingCount, sub.billingUnit);
  let periods = 0;
  if (anchor <= end) {
    while (at(periods + 1) <= end) periods += 1;
  } else {
    while (at(periods) > end) periods -= 1;
  }
  return toDateString(at(periods));
}

export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

// ---------- Money ----------

/** Monthly cost in minor units, used for totals and later for analytics. */
export function monthlyCostMinor(
  sub: Pick<Subscription, 'amountMinor' | 'billingCount' | 'billingUnit'>,
): number {
  const perUnit = sub.amountMinor / sub.billingCount;
  switch (sub.billingUnit) {
    case 'day':
      return (perUnit * 365) / 12;
    case 'week':
      return (perUnit * 52) / 12;
    case 'month':
      return perUnit;
    case 'year':
      return perUnit / 12;
  }
}

/**
 * "$9.99". With `whole`, rounded to whole units ("$14,913"), for totals where cents are noise;
 * single prices keep their cents.
 */
export function formatMoney(
  amountMinor: number,
  currency: string,
  { whole = false }: { whole?: boolean } = {},
): string {
  const amount = whole ? Math.round(amountMinor / 100) : amountMinor / 100;
  try {
    return localizeNumber(
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
      }).format(amount),
    );
  } catch {
    return localizeNumber(`${amount.toFixed(whole ? 0 : 2)} ${currency}`);
  }
}

/** Parses user input like `9.99`, `9,99` or `1 299.50` into minor units. */
export function parseAmount(text: string): number | null {
  const normalized = text.replace(/[\s ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

/** The amount for a text field, with the phone's decimal separator: 9.99 or 9,99. */
export function formatAmountInput(amountMinor: number): string {
  return (amountMinor / 100).toFixed(2).replace('.', formatPrefs().decimal);
}

// ---------- Totals ----------

/** Sum of monthly costs of subscriptions that are being paid for right now. */
export function monthlyTotalMinor(subs: Subscription[], today = new Date()): number {
  return Math.round(
    subs
      .filter((s) => !s.archived && statusOn(s, today) === 'active')
      .reduce((sum, s) => sum + monthlyCostMinor(s), 0),
  );
}

// ---------- Suggestions while typing ----------

/**
 * Up to `limit` options that start with `text`, or have a word that does, ignoring case.
 * Nothing is suggested for an empty field or once the text already equals an option.
 */
export function suggest(options: readonly string[], text: string, limit = 5): string[] {
  const query = text.trim().toLowerCase();
  if (!query) return [];
  if (options.some((option) => option.toLowerCase() === query)) return [];
  const starts = options.filter((option) => option.toLowerCase().startsWith(query));
  const words = options.filter(
    (option) =>
      !starts.includes(option) &&
      option
        .toLowerCase()
        .split(/\s+/)
        .some((word) => word.startsWith(query)),
  );
  return [...starts, ...words].slice(0, limit);
}

/** Payment methods of subscriptions that are still being paid, most used first. */
export function activePaymentMethods(subs: Subscription[]): string[] {
  const counts = new Map<string, number>();
  for (const sub of subs) {
    const method = sub.paymentMethod.trim();
    if (!method || sub.archived || sub.status === 'cancelled') continue;
    counts.set(method, (counts.get(method) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([method]) => method);
}

// ---------- Spending ----------

type Schedule = Pick<Subscription, 'nextChargeDate' | 'billingCount' | 'billingUnit'>;

/**
 * Charges on the schedule through `nextChargeDate` (followed in both directions) that fall on or
 * after `from` and before `until`.
 */
export function chargesBetween(schedule: Schedule, from: Date, until: Date): number {
  const anchor = parseDateString(schedule.nextChargeDate);
  if (!anchor || schedule.billingCount < 1 || from >= until) return 0;
  const at = (k: number) => addInterval(anchor, k * schedule.billingCount, schedule.billingUnit);
  // Walk back to the first charge on or after `from`, then forward until `until`.
  let k = 0;
  while (at(k) > from) k -= 1;
  while (at(k) < from) k += 1;
  let count = 0;
  while (at(k) < until) {
    count += 1;
    k += 1;
  }
  return count;
}

/** A plan the subscription had before a Change plan, with the days it applied. */
export type PastPlan = Schedule & {
  plan: string;
  amountMinor: number;
  currency: string;
  paymentMethod: string;
  /** `YYYY-MM-DD`, or empty when it ran from the subscription's start. */
  startsOn: string;
  /** `YYYY-MM-DD`, the first day of the next plan. */
  endsOn: string;
};

export type Spending = { currency: string; amountMinor: number; charges: number };

/**
 * What was paid from the start date up to today: each past plan over its own dates, then the
 * current plan from `planSince`, stopping at a pause or cancel date. Grouped by currency.
 * Null when the start date is unknown.
 */
export function totalSpent(
  sub: Subscription,
  pastPlans: PastPlan[],
  today: Date,
): Spending[] | null {
  const start = parseDateString(sub.startDate);
  if (!start) return null;
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const stop = paidUntil(sub);
  const end = stop && stop < tomorrow ? stop : tomorrow;

  const totals = new Map<string, Spending>();
  const add = (
    plan: Schedule & { amountMinor: number; currency: string },
    from: Date,
    until: Date,
  ) => {
    const charges = chargesBetween(plan, from < start ? start : from, until < end ? until : end);
    if (charges === 0) return;
    const total = totals.get(plan.currency) ?? {
      currency: plan.currency,
      amountMinor: 0,
      charges: 0,
    };
    total.amountMinor += charges * plan.amountMinor;
    total.charges += charges;
    totals.set(plan.currency, total);
  };

  for (const past of pastPlans) {
    const ends = parseDateString(past.endsOn);
    if (ends) add(past, parseDateString(past.startsOn) ?? start, ends);
  }
  add(sub, parseDateString(sub.planSince) ?? start, end);
  return [...totals.values()];
}

// ---------- Icons ----------

/** Background colours for letter icons. */
export const ICON_COLORS = [
  '#E5484D',
  '#F76B15',
  '#FFC53D',
  '#46A758',
  '#12A594',
  '#0090FF',
  '#3E63DD',
  '#6E56CF',
  '#D6409F',
  '#8D8D86',
  '#1C2024',
] as const;

/** Letter colours to pick from: white and near-black first, then the background colours. */
export const LETTER_COLORS = ['#FFFFFF', '#1C2024', ...ICON_COLORS.slice(0, -1)] as const;

export type IconColors = { background: string; letter: string };

const HEX = /^#[0-9A-F]{6}$/i;

/** The automatic background: one of `ICON_COLORS`, picked from the name so it stays the same. */
export function iconColor(name: string): string {
  let hash = 0;
  for (const char of name.trim().toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) | 0;
  // The last colour is near-black, kept for picking by hand.
  return ICON_COLORS[Math.abs(hash) % (ICON_COLORS.length - 1)];
}

/** The first letter or digit of the name, upper case, or "?" for an empty name. */
export function iconLetter(name: string): string {
  const first = [...name.trim()][0];
  return first ? first.toUpperCase() : '?';
}

/**
 * Colours stored in a subscription's `icon` field as "#background/#letter". Empty, or anything
 * else (such as an emoji saved by an earlier test build), means automatic.
 */
export function parseIcon(icon: string): IconColors | null {
  const [background, letter] = icon.split('/');
  return HEX.test(background ?? '') && HEX.test(letter ?? '') ? { background, letter } : null;
}

export function formatIcon(colors: IconColors): string {
  return `${colors.background}/${colors.letter}`;
}

/** The colours to draw: the chosen ones, or the automatic background with a white letter. */
export function iconColors(name: string, icon: string): IconColors {
  return parseIcon(icon) ?? { background: iconColor(name), letter: '#FFFFFF' };
}

/**
 * The subscription as it will be once its scheduled plan has started, with the plan it replaces
 * as a past plan ending that day. Null when nothing is scheduled. Used to work out charges and
 * reminders ahead before the change is saved for real on its day.
 */
export function afterScheduledPlan(
  sub: Subscription,
): { subscription: Subscription; replaced: PastPlan } | null {
  const next = sub.scheduledPlan;
  if (!next || !parseDateString(next.startsOn)) return null;
  return {
    subscription: {
      ...sub,
      plan: next.plan,
      amountMinor: next.amountMinor,
      currency: next.currency,
      billingCount: next.billingCount,
      billingUnit: next.billingUnit,
      paymentMethod: next.paymentMethod,
      nextChargeDate: next.startsOn,
      planSince: next.startsOn,
      scheduledPlan: null,
    },
    replaced: {
      plan: sub.plan,
      amountMinor: sub.amountMinor,
      currency: sub.currency,
      paymentMethod: sub.paymentMethod,
      billingCount: sub.billingCount,
      billingUnit: sub.billingUnit,
      nextChargeDate: sub.nextChargeDate,
      startsOn: sub.planSince,
      endsOn: next.startsOn,
    },
  };
}

/** Parses a stored scheduled plan, or null when there is none or it can't be read. */
export function parseScheduledPlan(text: string | null | undefined): ScheduledPlan | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text) as Partial<ScheduledPlan>;
    if (
      typeof value.startsOn !== 'string' ||
      !parseDateString(value.startsOn) ||
      typeof value.amountMinor !== 'number' ||
      typeof value.currency !== 'string' ||
      typeof value.billingCount !== 'number' ||
      !BILLING_UNITS.includes(value.billingUnit as BillingUnit)
    )
      return null;
    return {
      plan: typeof value.plan === 'string' ? value.plan : '',
      amountMinor: value.amountMinor,
      currency: value.currency,
      billingCount: value.billingCount,
      billingUnit: value.billingUnit as BillingUnit,
      paymentMethod: typeof value.paymentMethod === 'string' ? value.paymentMethod : '',
      startsOn: value.startsOn,
    };
  } catch {
    return null;
  }
}
