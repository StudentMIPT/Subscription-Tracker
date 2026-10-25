/** Domain types and pure helpers for subscriptions. No React or database code here. */

export type BillingUnit = 'day' | 'week' | 'month' | 'year';

export type SubscriptionStatus = 'trial' | 'active' | 'paused' | 'cancelled';

export const STATUSES: SubscriptionStatus[] = ['trial', 'active', 'paused', 'cancelled'];

export const BILLING_UNITS: BillingUnit[] = ['day', 'week', 'month', 'year'];

/** Starter categories seeded into the database on first launch. */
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
  paymentMethod: string;
  status: SubscriptionStatus;
  notes: string;
  archived: boolean;
};

export type SubscriptionInput = Omit<Subscription, 'id' | 'archived'>;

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

export function formatMoney(amountMinor: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
      amountMinor / 100,
    );
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
}

/** Parses user input like `9.99`, `9,99` or `1 299.50` into minor units. */
export function parseAmount(text: string): number | null {
  const normalized = text.replace(/[\s ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

export function formatAmountInput(amountMinor: number): string {
  return (amountMinor / 100).toFixed(2);
}

// ---------- List ordering ----------

const STATUS_ORDER: Record<SubscriptionStatus, number> = {
  trial: 0,
  active: 0,
  paused: 1,
  cancelled: 2,
};

/** Trial and active first by next charge, then paused, then cancelled; ties by name. */
export function sortForList(subs: Subscription[], today: Date): Subscription[] {
  const key = (s: Subscription) => upcomingChargeDate(s, today)?.getTime() ?? Infinity;
  return [...subs].sort(
    (a, b) =>
      STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
      key(a) - key(b) ||
      a.name.localeCompare(b.name),
  );
}

/** Sum of monthly costs of subscriptions that are being paid for right now. */
export function monthlyTotalMinor(subs: Subscription[]): number {
  return Math.round(
    subs
      .filter((s) => !s.archived && s.status === 'active')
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

/**
 * How many charges fell on or after `startDate` and on or before `today`, following the billing
 * schedule through `nextChargeDate` in both directions. Null when there is no valid start date.
 * Uses today's price and period for every charge, so it is an estimate until plan history exists.
 */
export function chargesSinceStart(
  sub: Pick<Subscription, 'startDate' | 'nextChargeDate' | 'billingCount' | 'billingUnit'>,
  today: Date,
): number | null {
  const start = parseDateString(sub.startDate);
  const anchor = parseDateString(sub.nextChargeDate);
  if (!start || !anchor || sub.billingCount < 1) return null;
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (start > end) return 0;

  const at = (k: number) => addInterval(anchor, k * sub.billingCount, sub.billingUnit);
  // Walk back to the first charge on or after the start, then forward until after today.
  let k = 0;
  while (at(k) > start) k -= 1;
  while (at(k) < start) k += 1;
  let count = 0;
  while (at(k) <= end) {
    count += 1;
    k += 1;
  }
  return count;
}
